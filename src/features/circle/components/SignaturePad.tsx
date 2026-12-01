import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import useCircleTheme from '@hooks/useCircleTheme';

export interface SignaturePadHandle {
  /** PNG in base64 (no prefix), or `null` when there's no stroke. */
  toPng: () => Promise<string | null>;
  clear: () => void;
}

interface Props {
  onChange?: (hasInk: boolean) => void;
  /** True while a finger is on the pad — the sheet locks its scroll meanwhile */
  onDrawingChange?: (drawing: boolean) => void;
}

const PAD_HEIGHT = 160;
const STROKE_WIDTH = 2.5;

/**
 * zena `SignaturePad` in react-native-svg: strokes are SVG paths built from
 * the touch, and the PNG comes from `Svg.toDataURL`. The pad stays white in
 * both themes so the ink reads like on paper; the PNG keeps a white fill too.
 */
const SignaturePad = forwardRef<SignaturePadHandle, Props>(({ onChange, onDrawingChange }, ref) => {
  const c = useCircleTheme().circle;
  const svgRef = useRef<Svg>(null);
  const [width, setWidth] = useState(0);
  const [paths, setPaths] = useState<string[]>([]);
  const current = useRef('');
  const inkRef = useRef(false);
  const [live, setLive] = useState('');

  const hasInk = paths.length > 0;

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: evt => {
          const { locationX: x, locationY: y } = evt.nativeEvent;
          current.current = `M${x.toFixed(1)},${y.toFixed(1)}`;
          setLive(current.current);
          onDrawingChange?.(true);
        },
        onPanResponderMove: evt => {
          const { locationX: x, locationY: y } = evt.nativeEvent;
          current.current += ` L${x.toFixed(1)},${y.toFixed(1)}`;
          setLive(current.current);
        },
        onPanResponderRelease: () => {
          const stroke = current.current;
          current.current = '';
          setLive('');
          onDrawingChange?.(false);
          // A tap without movement leaves no visible ink.
          if (stroke.includes('L')) {
            setPaths(prev => [...prev, stroke]);
            if (!inkRef.current) {
              inkRef.current = true;
              onChange?.(true);
            }
          }
        },
        onPanResponderTerminate: () => {
          current.current = '';
          setLive('');
          onDrawingChange?.(false);
        },
      }),
    [onChange, onDrawingChange],
  );

  useImperativeHandle(ref, () => ({
    toPng: () =>
      new Promise(resolve => {
        if (!hasInk || !svgRef.current) {
          resolve(null);
          return;
        }
        svgRef.current.toDataURL(base64 => resolve(base64 || null));
      }),
    clear: () => {
      setPaths([]);
      inkRef.current = false;
      onChange?.(false);
    },
  }));

  return (
    <View
      testID="sign.pad"
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={[styles.pad, { borderColor: c.dashedBorder, backgroundColor: c.signaturePadBackground }]}
      // PanResponder hands its handlers as props to spread, as in BottomSheet.
      // eslint-disable-next-line react/jsx-props-no-spreading
      {...responder.panHandlers}
    >
      {width > 0 && (
        <Svg ref={svgRef} width={width} height={PAD_HEIGHT} pointerEvents="none">
          <Rect x={0} y={0} width={width} height={PAD_HEIGHT} fill={c.signaturePadBackground} />
          {[...paths, live].filter(Boolean).map((d, i) => (
            <Path
              // Strokes are append-only, so the index is stable.
              // eslint-disable-next-line react/no-array-index-key
              key={i}
              d={d}
              stroke={c.signatureInk}
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
        </Svg>
      )}
    </View>
  );
});

SignaturePad.displayName = 'SignaturePad';

const styles = StyleSheet.create({
  pad: { height: PAD_HEIGHT, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', overflow: 'hidden' },
});

export default SignaturePad;
