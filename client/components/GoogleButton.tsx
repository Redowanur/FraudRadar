"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AuthResponse } from "@/lib/types";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: object) => void;
          renderButton: (el: HTMLElement, options: object) => void;
        };
      };
    };
  }
}

export default function GoogleButton({
  onSuccess,
  onError,
}: {
  onSuccess: () => void;
  onError: (message: string) => void;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const { signIn } = useAuth();
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!CLIENT_ID || !slot.current) return;
    const el = slot.current;

    const render = () => {
      if (!window.google) return;
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: async (response: { credential: string }) => {
          try {
            const auth = await api<AuthResponse>("/auth/google", {
              method: "POST",
              body: JSON.stringify({ id_token: response.credential }),
            });
            signIn(auth);
            onSuccess();
          } catch (e) {
            onError(e instanceof Error ? e.message : "Google sign-in failed");
          }
        },
      });
      window.google.accounts.id.renderButton(el, {
        theme: "filled_black",
        size: "large",
        width: 320,
        text: "continue_with",
        shape: "pill",
      });
    };

    if (window.google) {
      render();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = render;
    script.onerror = () => setUnavailable(true);
    document.head.appendChild(script);
  }, [signIn, onSuccess, onError]);

  if (!CLIENT_ID) {
    return (
      <p className="text-center text-xs text-white/40">
        Google login not configured — set{" "}
        <code className="text-white/60">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code>
      </p>
    );
  }
  if (unavailable) {
    return <p className="text-center text-xs text-white/40">Google sign-in failed to load.</p>;
  }
  return <div ref={slot} className="flex justify-center" />;
}
