import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

declare global {
    interface Window {
        grecaptcha?: {
            ready: (cb: () => void) => void;
            render: (
                container: HTMLElement,
                parameters: {
                    sitekey: string;
                    callback?: (token: string) => void;
                    "expired-callback"?: () => void;
                    "error-callback"?: () => void;
                }
            ) => number;
            reset: (widgetId?: number) => void;
        };
    }
}

export interface CaptchaFieldHandle {
    reset: () => void;
}

interface CaptchaFieldProps {
    onTokenChange: (token: string) => void;
    className?: string;
}

const SCRIPT_ID = "google-recaptcha-v2-script";

function loadRecaptchaScript(): Promise<void> {
    return new Promise((resolve, reject) => {
        if (window.grecaptcha?.render) {
            resolve();
            return;
        }

        const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
        if (existing) {
            existing.addEventListener("load", () => resolve(), { once: true });
            existing.addEventListener("error", () => reject(new Error("Gagal memuat skrip reCAPTCHA")), {
                once: true,
            });
            return;
        }

        const script = document.createElement("script");
        script.id = SCRIPT_ID;
        script.src = "https://www.google.com/recaptcha/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Gagal memuat skrip reCAPTCHA"));
        document.head.appendChild(script);
    });
}

export const CaptchaField = forwardRef<CaptchaFieldHandle, CaptchaFieldProps>(
    ({ onTokenChange, className = "" }, ref) => {
        const containerRef = useRef<HTMLDivElement | null>(null);
        const widgetIdRef = useRef<number | null>(null);
        const [loadError, setLoadError] = useState<string>("");

        const siteKey = (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined)?.trim() || "";

        useImperativeHandle(ref, () => ({
            reset: () => {
                onTokenChange("");
                if (window.grecaptcha && widgetIdRef.current !== null) {
                    try {
                        window.grecaptcha.reset(widgetIdRef.current);
                    } catch {
                        // Abaikan jika widget belum siap di-reset
                    }
                }
            },
        }));

        useEffect(() => {
            if (!siteKey) {
                setLoadError("VITE_RECAPTCHA_SITE_KEY belum diatur di file .env.");
                return;
            }

            let cancelled = false;

            loadRecaptchaScript()
                .then(() => {
                    if (cancelled || !containerRef.current || !window.grecaptcha) return;
                    if (widgetIdRef.current !== null) return;

                    window.grecaptcha.ready(() => {
                        if (cancelled || !containerRef.current || !window.grecaptcha) return;
                        containerRef.current.innerHTML = "";
                        widgetIdRef.current = window.grecaptcha.render(containerRef.current, {
                            sitekey: siteKey,
                            callback: (token: string) => {
                                setLoadError("");
                                onTokenChange(token);
                            },
                            "expired-callback": () => {
                                onTokenChange("");
                            },
                            "error-callback": () => {
                                onTokenChange("");
                                setLoadError("Terjadi gangguan saat memuat verifikasi CAPTCHA.");
                            },
                        });
                    });
                })
                .catch((err: unknown) => {
                    if (!cancelled) {
                        setLoadError(err instanceof Error ? err.message : "Gagal memuat CAPTCHA.");
                    }
                });

            return () => {
                cancelled = true;
            };
        }, [siteKey, onTokenChange]);

        return (
            <div className={className}>
                <div ref={containerRef} />
                {loadError && <p className="mt-1 text-xs text-red-600">{loadError}</p>}
            </div>
        );
    }
);

CaptchaField.displayName = "CaptchaField";