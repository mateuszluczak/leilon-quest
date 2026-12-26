"use client";

import { useTranslation } from "@/lib/i18n";
import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { theme?: "parchment" | "dark" };

export default function PasswordInput({ theme = "parchment", style, id, ...props }: Props) {
  const tr = useTranslation();
  const generatedId = useId();
  const [visible, setVisible] = useState(false);
  const inputId = id ?? generatedId;
  return <div className="password-field" data-theme={theme}>
    <input {...props} id={inputId} type={visible ? "text" : "password"} autoComplete={props.autoComplete ?? "current-password"}
      autoCapitalize="none" spellCheck={false} style={{ ...style, paddingRight: 48 }} />
    <button type="button" className="password-visibility" aria-label={visible ? tr("Hide password") : tr("Show password")}
      aria-controls={inputId} aria-pressed={visible} onClick={() => setVisible((value) => !value)}>
      {visible ? <EyeOff size={19} /> : <Eye size={19} />}
    </button>
  </div>;
}
