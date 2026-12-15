/**
 * useChatSocket — realtime 1-to-1 chat over the zena chat WebSocket.
 *
 * The backend exposes a Cloudflare Durable Object (chat worker). Since 14 Dec 2026 it
 * requires a signed pass: before every connect (and reconnect) the app asks
 * GET /api/chat/ws-token?conversationId= with its session and opens the `url` it
 * returns as is — it already has the right host per environment and the pass. A
 * pass lives 5 minutes and is only checked on connect, so an open socket never
 * expires; a reconnect always asks for a new one. The server sets the sender from
 * the pass. On connect the
 * DO replays the full message history (snake_case frames) and then broadcasts live
 * messages (camelCase frames) to every connected client. Sending a message is done
 * over the socket — there is no REST endpoint for it.
 *
 * Lifecycle is intentionally scoped to the active, foregrounded chat screen:
 *   - opens on mount,
 *   - closes when the app backgrounds (AppState !== 'active') and reopens on foreground,
 *   - closes on unmount.
 * No background work is performed; "new message while away" is a push-notification concern.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { logError } from '@utilities/crashlytics';
import { toIsoTimestamp } from '@utilities/date';
import { apiGet, ApiError } from '@api/client';
import { reportError } from '@utilities/errorReport';
import { ChatMessage } from '../types';

/** zena GET /api/chat/ws-token: the pass and the socket URL to open as is. */
interface ChatPass {
  token: string;
  expiresAt: number;
  url: string;
}

/** Reconnect delay; a pass request that keeps failing backs off a little more. */
const RETRY_MS = 3000;
/** Report to the backoffice once a conversation fails this many opens in a row. */
const REPORT_AFTER = 3;

export type ChatSocketStatus = 'connecting' | 'open' | 'closed';

interface UseChatSocketResult {
  messages: ChatMessage[];
  status: ChatSocketStatus;
  /** Sends a message over the socket. Returns false if the socket is not open. */
  send: (content: string) => boolean;
  /** Merges externally-loaded messages (e.g. REST history) into the thread. */
  addMessages: (messages: ChatMessage[]) => void;
}

/** Maps either a snake_case history frame or a camelCase live frame to a ChatMessage. */
function normalizeFrame(raw: any): ChatMessage | null {
  const id = raw?.id;
  const senderId = raw?.senderId ?? raw?.sender_id;
  const content = raw?.content;
  if (!id || senderId == null || content == null) return null;
  const rawRead = raw?.isRead ?? raw?.is_read;
  return {
    id: String(id),
    senderId: String(senderId),
    content: String(content),
    isRead: rawRead === true || rawRead === 1,
    createdAt: toIsoTimestamp(raw?.createdAt ?? raw?.created_at),
  };
}

function byCreatedAt(a: ChatMessage, b: ChatMessage): number {
  return a.createdAt.localeCompare(b.createdAt);
}

/**
 * Merges one message into the thread: dedups by id, reconciles an optimistic send with
 * its server echo, otherwise inserts in chronological order. Shared by REST history
 * seeding and live socket frames so there is a single merge path.
 */
function mergeOne(prev: ChatMessage[], incoming: ChatMessage, selfId: string): ChatMessage[] {
  if (prev.some(m => m.id === incoming.id)) {
    return prev.map(m => (m.id === incoming.id ? incoming : m));
  }
  if (incoming.senderId === selfId) {
    const idx = prev.findIndex(
      m => m.pending && m.senderId === selfId && m.content === incoming.content,
    );
    if (idx !== -1) {
      const next = [...prev];
      next[idx] = incoming;
      return next;
    }
  }
  return [...prev, incoming].sort(byCreatedAt);
}

export default function useChatSocket(
  conversationId: string | null,
  currentUserId: string,
): UseChatSocketResult {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ChatSocketStatus>('connecting');
  const socketRef = useRef<WebSocket | null>(null);
  const optimisticSeq = useRef(0);

  // Reset the thread whenever the conversation changes.
  useEffect(() => {
    setMessages([]);
  }, [conversationId]);

  const handleFrame = useCallback(
    (rawData: string) => {
      let parsed: any;
      try {
        parsed = JSON.parse(rawData);
      } catch {
        return;
      }
      if (parsed?.type === 'error') {
        logError(new Error(`chat socket error: ${parsed.message}`), 'useChatSocket');
        return;
      }
      if (parsed?.type !== 'message') return;
      const incoming = normalizeFrame(parsed);
      if (!incoming) return;
      setMessages(prev => mergeOne(prev, incoming, currentUserId));
    },
    [currentUserId],
  );

  /** Seeds/merges a batch of messages (e.g. REST history) into the thread. */
  const addMessages = useCallback(
    (incoming: ChatMessage[]) => {
      if (!incoming.length) return;
      setMessages(prev => incoming.reduce((acc, m) => mergeOne(acc, m, currentUserId), prev));
    },
    [currentUserId],
  );

  useEffect(() => {
    if (!conversationId || !currentUserId) {
      setStatus('closed');
      return undefined;
    }

    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    // True while the screen is mounted AND foregrounded — gates auto-reconnect.
    let shouldConnect = true;
    // A pass request is in flight (connect is async now).
    let connecting = false;
    // Opens that failed in a row, and whether this conversation was reported.
    let failedOpens = 0;
    let reported = false;
    let lastHost = '';

    const noteFailedOpen = (detail: Record<string, unknown>) => {
      failedOpens += 1;
      if (failedOpens >= REPORT_AFTER && !reported) {
        reported = true;
        reportError({
          kind: 'websocket',
          message: 'El chat no consigue conectar',
          route: 'chat',
          feature: 'friendChat',
          context: { host: lastHost, attempts: failedOpens, ...detail },
        });
      }
    };

    const scheduleReconnect = () => {
      if (!shouldConnect) return;
      clearReconnect();
      reconnectTimer = setTimeout(connect, RETRY_MS);
    };

    const clearReconnect = () => {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const clearHeartbeat = () => {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    };

    // The chat worker keeps WebSockets in memory with a plain `ws.accept()` and has no
    // ping/pong or keepalive. Without traffic, an idle socket gets dropped by the mobile
    // radio / NAT / edge, and the client stops receiving live messages with no clean
    // close. A lightweight app-level heartbeat keeps the connection warm; the DO ignores
    // unknown message types, so the ping is harmless server-side.
    const HEARTBEAT_MS = 25000;
    const startHeartbeat = () => {
      clearHeartbeat();
      heartbeatTimer = setInterval(() => {
        const s = socketRef.current;
        if (s && s.readyState === WebSocket.OPEN) {
          try {
            s.send(JSON.stringify({ type: 'ping' }));
          } catch {
            // A failed send means a dead socket — close it so onclose triggers reconnect.
            try {
              s.close();
            } catch {
              // ignore
            }
          }
        }
      }, HEARTBEAT_MS);
    };

    const connect = async () => {
      if (
        !shouldConnect ||
        connecting ||
        (socket &&
          (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING))
      ) {
        return;
      }
      clearReconnect();
      setStatus('connecting');
      // A new pass for every open: one older than 5 minutes gets a 401.
      connecting = true;
      let pass: ChatPass;
      try {
        pass = await apiGet<ChatPass>(
          `/chat/ws-token?conversationId=${encodeURIComponent(conversationId)}`,
        );
      } catch (err) {
        connecting = false;
        if (!shouldConnect) return;
        setStatus('closed');
        const status = err instanceof ApiError ? err.status : undefined;
        noteFailedOpen({ step: 'ws-token', status });
        // 404: not this user's conversation — retrying won't change it.
        if (status !== 404) scheduleReconnect();
        return;
      }
      connecting = false;
      if (!shouldConnect) return;
      try {
        [lastHost] = pass.url.replace(/^wss?:\/\//, '').split(/[/?]/);
      } catch {
        lastHost = '';
      }
      const next = new WebSocket(pass.url);
      let opened = false;
      socket = next;
      socketRef.current = next;
      next.onopen = () => {
        // Ignore a stale socket that a newer reconnect already superseded.
        if (socketRef.current !== next) return;
        opened = true;
        failedOpens = 0;
        setStatus('open');
        startHeartbeat();
      };
      next.onmessage = e => handleFrame(e.data as string);
      next.onclose = (e: { code?: number; reason?: string }) => {
        // A delayed close from an old socket must NOT clobber the current one's status
        // or kill its heartbeat — otherwise the banner sticks on "Reconectando…" while
        // the live socket is actually open. Only the current socket drives reconnection.
        if (socketRef.current !== next) return;
        clearHeartbeat();
        socketRef.current = null;
        setStatus('closed');
        if (!opened && shouldConnect) noteFailedOpen({ code: e?.code, reason: e?.reason });
        // Retry while the screen is active (cold worker / transient drop), like the
        // web client — with a fresh pass.
        scheduleReconnect();
      };
      // onclose follows an error and handles status + retry; nothing extra needed here.
      next.onerror = () => {};
    };

    const disconnect = () => {
      clearReconnect();
      clearHeartbeat();
      if (socket) {
        try {
          socket.close();
        } catch {
          // ignore
        }
        socket = null;
      }
      socketRef.current = null;
      setStatus('closed');
    };

    connect();

    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        shouldConnect = true;
        connect();
      } else {
        shouldConnect = false;
        disconnect();
      }
    });

    return () => {
      shouldConnect = false;
      sub.remove();
      disconnect();
    };
  }, [conversationId, currentUserId, handleFrame]);

  const send = useCallback(
    (content: string): boolean => {
      const trimmed = content.trim();
      const socket = socketRef.current;
      if (!trimmed || !conversationId || !socket || socket.readyState !== WebSocket.OPEN) {
        if (trimmed && conversationId) {
          reportError({
            kind: 'websocket',
            message: 'No se pudo enviar el mensaje del chat',
            route: 'chat',
            feature: 'friendChat',
            context: { readyState: socket?.readyState ?? null },
          });
        }
        return false;
      }
      // The server takes the sender and the conversation from the pass.
      try {
        socket.send(JSON.stringify({ type: 'message', content: trimmed }));
      } catch (err) {
        reportError({
          kind: 'websocket',
          message: err instanceof Error ? err.message : 'Chat send failed',
          route: 'chat',
          feature: 'friendChat',
          context: { readyState: socket.readyState },
        });
        return false;
      }
      optimisticSeq.current += 1;
      const optimistic: ChatMessage = {
        id: `temp-${Date.now()}-${optimisticSeq.current}`,
        senderId: currentUserId,
        content: trimmed,
        isRead: false,
        createdAt: new Date().toISOString(),
        pending: true,
      };
      setMessages(prev => [...prev, optimistic]);
      return true;
    },
    [conversationId, currentUserId],
  );

  return { messages, status, send, addMessages };
}
