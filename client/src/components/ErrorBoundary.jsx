import { Component } from "react";
import HI from "../i18n/hi.js";
import { subscribeServerDown } from "../services/apiClient.js";

// This screen sits outside the providers, so it reads the saved language itself
const tr = (s) => {
  try {
    return localStorage.getItem("lang") === "hi" ? HI[s] ?? s : s;
  } catch {
    return s;
  }
};

// Catches any render / lazy-load error in the pages below it and shows a friendly
// "server down" screen instead of a blank page. Never shows the technical error to the user.
// With `listenApi`, it also shows the same screen when an API call hits a network / 5xx failure.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidMount() {
    if (this.props.listenApi) this.unsubscribe = subscribeServerDown(() => this.setState({ failed: true }));
  }

  componentWillUnmount() {
    this.unsubscribe?.();
  }

  componentDidCatch(error, info) {
    console.error("Page crashed:", error, info?.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 px-4 font-sans">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
          <h1 className="mb-2 text-2xl font-bold text-[#4A0E1E] dark:text-white">{tr("Server is down")}</h1>
          <p className="mb-6 text-sm text-gray-500 dark:text-gray-300">
            {tr("Our site is not working right now. Please try again in a few minutes.")}
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <button
              onClick={() => window.location.reload()}
              className="rounded-lg bg-[#E8731A] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              {tr("Try again")}
            </button>
            <button
              // full page load: also resets any broken app state
              onClick={() => window.location.assign("/")}
              className="rounded-lg border border-gray-300 px-6 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              {tr("Go to Home")}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
