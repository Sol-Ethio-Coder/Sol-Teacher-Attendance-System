export default function Footer({ className = '' }) {
  return (
    <footer className={`px-4 py-4 text-center text-xs text-ink-500 dark:text-ink-400 ${className}`}>
      Developer:{' '}
      <a className="link" href="https://sol-ethio-coder.netlify.app" target="_blank" rel="noopener noreferrer">Sol Ethio Coder</a>
    </footer>
  );
}