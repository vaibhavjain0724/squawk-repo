let activeErrorHandler = null;
let activeRejectionHandler = null;
let activeTarget = null;

/**
 * Install global browser listeners for uncaught errors and unhandled promise rejections.
 */
export function installGlobalHandlers(config, captureFn, target = globalThis.window) {
  uninstallGlobalHandlers();

  if (!target || typeof target.addEventListener !== "function") {
    return;
  }

  activeTarget = target;

  if (config.captureUnhandledErrors) {
    activeErrorHandler = (event) => {
      const error = event?.error ?? new Error(event?.message || "Uncaught error");
      const context = {
        mechanism: "window.onerror",
        ...(event?.filename ? { filename: event.filename } : {}),
        ...(typeof event?.lineno === "number" ? { lineno: event.lineno } : {}),
        ...(typeof event?.colno === "number" ? { colno: event.colno } : {})
      };

      void captureFn(error, context);
    };

    target.addEventListener("error", activeErrorHandler);
  }

  if (config.captureUnhandledRejections) {
    activeRejectionHandler = (event) => {
      const reason = event?.reason ?? new Error("Unhandled promise rejection");
      void captureFn(reason, { mechanism: "unhandledrejection" });
    };

    target.addEventListener("unhandledrejection", activeRejectionHandler);
  }
}

/**
 * Remove any previously installed global browser listeners.
 */
export function uninstallGlobalHandlers() {
  if (!activeTarget || typeof activeTarget.removeEventListener !== "function") {
    activeErrorHandler = null;
    activeRejectionHandler = null;
    activeTarget = null;
    return;
  }

  if (activeErrorHandler) {
    activeTarget.removeEventListener("error", activeErrorHandler);
    activeErrorHandler = null;
  }

  if (activeRejectionHandler) {
    activeTarget.removeEventListener("unhandledrejection", activeRejectionHandler);
    activeRejectionHandler = null;
  }

  activeTarget = null;
}
