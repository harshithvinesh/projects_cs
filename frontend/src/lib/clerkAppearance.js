import { useEffect, useState } from 'react';
import { moodById } from './moods';

function readThemeAndMood() {
  const root = document.documentElement;
  const light = root.dataset.theme === 'light';
  const moodKey = (root.dataset.mood || 'classic').toUpperCase();
  return { light, mood: moodById(moodKey) };
}

export function buildClerkAppearance({ light, mood }) {
  const bg = light ? '#fbfaf7' : '#131312';
  const inputBg = light ? '#ffffff' : '#161615';
  const text = light ? '#0d0d0c' : '#f1f0ec';
  const textMuted = light ? '#63625c' : '#908f8a';
  const border = light ? '#dcdad3' : '#262624';
  const danger = light ? '#c2412d' : '#ff8f7d';
  const primary = (light ? mood.tintLight : mood.tintDark) || text;
  const primaryText = (light ? mood.textLight : mood.textDark) || (light ? '#f4f3ef' : '#0a0a0a');

  return {
    variables: {
      colorPrimary: primary,
      colorPrimaryForeground: primaryText,
      colorBackground: bg,
      colorText: text,
      colorTextSecondary: textMuted,
      colorInputBackground: inputBg,
      colorInputText: text,
      colorNeutral: text,
      colorDanger: danger,
      borderRadius: '14px',
      fontFamily: "'Anek Latin', system-ui, sans-serif",
      fontFamilyButtons: "'Anek Latin', system-ui, sans-serif",
    },
    elements: {
      rootBox: { width: '100%' },
      cardBox: { boxShadow: 'none', border: 'none', width: '100%' },
      card: {
        backgroundColor: 'transparent',
        boxShadow: 'none',
        border: 'none',
        padding: 0,
        gap: '16px',
      },
      headerTitle: { display: 'none' },
      headerSubtitle: { display: 'none' },
      formFieldLabel: {
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        fontSize: '11px',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: textMuted,
      },
      formFieldInput: {
        border: `1px solid ${border}`,
        borderRadius: '10px',
        backgroundColor: inputBg,
        color: text,
        minHeight: '44px',
      },
      formButtonPrimary: {
        backgroundColor: primary,
        color: primaryText,
        borderRadius: '999px',
        minHeight: '44px',
        fontWeight: 500,
        boxShadow: 'none',
      },
      socialButtonsBlockButton: {
        border: `1px solid ${border}`,
        borderRadius: '999px',
        minHeight: '44px',
        backgroundColor: inputBg,
        color: text,
      },
      footer: { background: 'transparent' },
      footerActionLink: { color: primary },
      dividerLine: { backgroundColor: border },
      dividerText: {
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        fontSize: '11px',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        color: textMuted,
      },
    },
  };
}

// Tracks <html data-theme> and <html data-mood> so Clerk UI stays aligned with Lab notebook tokens.
export function useClerkAppearance() {
  const [state, setState] = useState(readThemeAndMood);

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => setState(readThemeAndMood()));
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-mood'] });
    return () => observer.disconnect();
  }, []);

  return buildClerkAppearance(state);
}
