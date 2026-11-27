import { useLanguage } from "../context/LanguageContext.jsx";

export const emptyCode = () => Array(6).fill("");

export function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export default function OtpInputs({ digits, onChange, inputs, disabled, readOnly }) {
  const { t } = useLanguage();

  function enterDigits(index, value) {
    const incoming = value.replace(/[^0-9]/g, "").slice(0, 6);
    const start = incoming.length === 6 ? 0 : index;
    const next = [...digits];
    if (!incoming) next[index] = "";
    else incoming.split("").forEach((digit, offset) => {
      if (start + offset < 6) next[start + offset] = digit;
    });
    onChange(next);
    if (incoming) inputs.current[Math.min(start + incoming.length, 5)]?.focus();
  }

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-gray-700">{t("Verification code")}</legend>
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => { inputs.current[index] = element; }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            aria-label={t("Digit {digit} of 6", { digit: index + 1 })}
            className="min-w-0 rounded-lg border border-gray-300 bg-white py-3 text-center text-lg font-semibold outline-none focus:ring-2 focus:ring-[#E8731A] disabled:opacity-50"
            value={digit}
            disabled={disabled}
            readOnly={readOnly}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => enterDigits(index, event.target.value)}
            onPaste={(event) => {
              event.preventDefault();
              if (!readOnly) enterDigits(index, event.clipboardData.getData("text"));
            }}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !digit && index > 0) inputs.current[index - 1]?.focus();
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}
