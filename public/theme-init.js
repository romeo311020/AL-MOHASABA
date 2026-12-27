// Applies the saved theme before first paint (external file so the CSP can forbid inline scripts).
try { if (localStorage.getItem('mohasaba-theme') === 'navy') document.documentElement.dataset.theme = 'navy' } catch { /* storage unavailable */ }
