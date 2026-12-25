import { useSyncExternalStore } from "react";
const never = () => () => {};
/** False until the page's code runs. Before that the browser would submit a form by itself. */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);
