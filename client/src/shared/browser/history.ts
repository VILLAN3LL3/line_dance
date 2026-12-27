/** Browser history access for view models; keeps `globalThis.history` out of components. */
export const browserHistory = {
  canGoBack(): boolean {
    return globalThis.history.length > 1;
  },
};
