const noop = () => null;
module.exports = { Camera: noop, useCameraDevice: () => null, useCameraPermission: () => ({ hasPermission: false, requestPermission: async () => false }),
  useFrameProcessor: () => undefined, useResizePlugin: () => ({ resize: noop }), Worklets: { createRunOnJS: (f) => f }, BleManager: function () {}, default: {} };
