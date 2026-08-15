import '@testing-library/jest-native/extend-expect';

// Required for renderHook / act with React 19 in Jest.
global.IS_REACT_ACT_ENVIRONMENT = true;
