/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Poppins", "ui-sans-serif", "system-ui", "sans-serif"],
        script: ["'Dancing Script'", "cursive"],
      },
      colors: {
        // Black & gold theme (token names kept so components don't change)
        maroon: "#0B0B0B", // primary dark (black)
        diwali: "#B8860B", // deep gold accent
        gold: "#D4AF37", // logo gold
        badge: "#FF4040",
      },
      keyframes: {
        fadeIn: { "0%": { opacity: 0 }, "100%": { opacity: 1 } },
        scaleIn: { "0%": { opacity: 0, transform: "scale(0.95)" }, "100%": { opacity: 1, transform: "scale(1)" } },
        slideUp: { "0%": { transform: "translateY(100%)" }, "100%": { transform: "translateY(0)" } },
        slideInLeft: { "0%": { transform: "translateX(-100%)" }, "100%": { transform: "translateX(0)" } },
        fadeUp: { "0%": { opacity: 0, transform: "translateY(24px)" }, "100%": { opacity: 1, transform: "translateY(0)" } },
        fadeInLeft: {
          "0%": { opacity: 0, transform: "translateX(-40px)" },
          "100%": { opacity: 1, transform: "translateX(0)" },
        },
        fadeInRight: {
          "0%": { opacity: 0, transform: "translateX(40px)" },
          "100%": { opacity: 1, transform: "translateX(0)" },
        },
      },
      animation: {
        "fade-in": "fadeIn 0.2s ease-out both",
        "scale-in": "scaleIn 0.2s ease-out both",
        "slide-up": "slideUp 0.3s ease-out both",
        "slide-in-left": "slideInLeft 0.3s ease-out both",
        "fade-up": "fadeUp 0.6s ease-out both",
        "fade-in-left": "fadeInLeft 0.9s ease-out both",
        "fade-in-right": "fadeInRight 0.9s ease-out 0.2s both",
      },
    },
  },
  plugins: [],
};
