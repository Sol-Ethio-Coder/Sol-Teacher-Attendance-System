import { useState } from 'react';
import { Download, Share } from 'lucide-react';
import { usePWAInstall } from '../lib/hooks.js';
import { Modal } from './ui.jsx';

export default function InstallButton({ className = 'btn-ghost' }) {
  const { canInstall, ios, install } = usePWAInstall();
  const [help, setHelp] = useState(false);
  if (!canInstall && !ios) return null;
  return (
    <>
      <button className={className} onClick={canInstall ? install : () => setHelp(true)}><Download size={16} /> Install app</button>
      {help && (
        <Modal title="Install on iPhone / iPad" onClose={() => setHelp(false)} footer={<button className="btn-primary" onClick={() => setHelp(false)}>Got it</button>}>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>Open this site in <b>Safari</b>.</li>
            <li>Tap the Share button <Share size={14} className="inline" />.</li>
            <li>Choose <b>Add to Home Screen</b>, then tap <b>Add</b>.</li>
          </ol>
        </Modal>
      )}
    </>
  );
}
