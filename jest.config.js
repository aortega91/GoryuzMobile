module.exports = {
  preset: 'react-native',
  // Redux Toolkit and its dependencies ship ESM, which Jest must transpile.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@reduxjs/toolkit|immer|redux|redux-thunk|reselect)/)',
  ],
};
