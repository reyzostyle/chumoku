import { useState } from 'react';
import { CopyOutlineIcon as Copy } from '@solar-icons/react';
import { Check, Claude, Codex } from './BrandIcons';

// One address for everyone: the app that gets it sends its person to /connect.
export const MCP_URL = 'https://chumoku.co/mcp';
const ADD_TO_CLAUDE = `https://claude.ai/customize/connectors?${new URLSearchParams({ modal: 'add-custom-connector', connectorName: 'Chumoku', connectorUrl: MCP_URL })}`;
const CODEX = `codex mcp add chumoku --url ${MCP_URL}`;

// The address to copy, and the two apps that can be opened or set up from here.
// On the landing page and in Settings.
export function McpConnect() {
  const [copied, setCopied] = useState<'link' | 'codex' | null>(null);
  const copy = async (what: 'link' | 'codex') => {
    try { await navigator.clipboard.writeText(what === 'link' ? MCP_URL : CODEX); setCopied(what); } catch { /* it can be selected */ }
  };
  return (
    <div className="mcp-add">
      <div className="mcp-url">
        <code>{MCP_URL.replace('https://', '')}</code>
        <button type="button" onClick={() => copy('link')}>{copied === 'link' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied === 'link' ? 'Copied' : 'Copy'}</button>
      </div>
      <div className="mcp-apps">
        <a className="btn btn--primary" href={ADD_TO_CLAUDE} target="_blank" rel="noopener noreferrer"><Claude className="w-4 h-4" />Add to Claude</a>
        <button type="button" className="btn btn--secondary" onClick={() => copy('codex')}><Codex className="w-4 h-4" />{copied === 'codex' ? 'Copied' : 'Copy for Codex'}</button>
      </div>
      {copied === 'codex' && <p className="text-[13px]" style={{ color: 'var(--text-muted)' }} role="status">Paste it in a terminal.</p>}
    </div>
  );
}
