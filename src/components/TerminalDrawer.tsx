import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Terminal, ChevronUp, ChevronDown, Volume2, VolumeX, Disc3 } from 'lucide-react';
import { LAB_PROJECTS, PROFILE, SKILL_GROUPS } from '../data/portfolioData';
import { ZoopText } from './ZoopText';
import { soundEngine } from '../utils/soundEngine';

interface TerminalLine {
  id: number;
  kind: 'cmd' | 'out' | 'accent' | 'error';
  text: string;
}

interface TerminalDrawerProps {
  theme: 'light' | 'dark';
  onToggleTheme: (next?: 'light' | 'dark') => void;
  jazzOn: boolean;
  onToggleJazz: () => void;
  sfxOn: boolean;
  onToggleSfx: () => void;
  isOpen: boolean;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const AVAILABLE_COMMANDS = [
  'help',
  'whoami',
  'nmap',
  'cat skills.txt',
  'cat projects.json',
  'uname -a',
  'theme light',
  'theme dark',
  'jazz on',
  'jazz off',
  'clear',
  'exit',
];

export const TerminalDrawer: React.FC<TerminalDrawerProps> = ({
  theme,
  onToggleTheme,
  jazzOn,
  onToggleJazz,
  sfxOn,
  onToggleSfx,
  isOpen,
  setIsOpen,
}) => {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 1,
      kind: 'accent',
      text: '┌──(ebenezer㉿kali-hyprland)-[~] // Interactive Portfolio Shell v1.0',
    },
    {
      id: 2,
      kind: 'out',
      text: "Type 'help' or try: whoami | nmap | cat skills.txt | cat projects.json",
    },
  ]);

  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lineIdRef = useRef(3);

  const appendLines = (entries: Array<{ kind: TerminalLine['kind']; text: string }>) => {
    setLines((prev) => [
      ...prev,
      ...entries.map((e) => ({ ...e, id: lineIdRef.current++ })),
    ]);
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 140);
    }
  }, [isOpen]);

  const executeCommand = (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;

    appendLines([{ kind: 'cmd', text: `ebenezer@kali:~$ ${cmd}` }]);
    setHistory((prev) => [cmd, ...prev]);
    setHistIdx(-1);

    const lower = cmd.toLowerCase();

    if (lower === 'help') {
      appendLines([
        { kind: 'accent', text: 'Available commands:' },
        { kind: 'out', text: '  whoami              - Profile, university, OS setup & availability' },
        { kind: 'out', text: '  nmap                - Simulated security focus & open skill ports scan' },
        { kind: 'out', text: '  cat skills.txt      - Print complete cybersecurity arsenal' },
        { kind: 'out', text: '  cat projects.json   - Output structured lab & project JSON' },
        { kind: 'out', text: '  uname -a            - Workstation OS & compositor info' },
        { kind: 'out', text: '  theme <light|dark>  - Switch Swiss-Grid / Cyber-Dark theme' },
        { kind: 'out', text: '  jazz <on|off>       - Toggle ambient lo-fi jazz audio' },
        { kind: 'out', text: '  clear | exit        - Clear buffer or close terminal drawer' },
      ]);
      return;
    }

    if (lower === 'whoami') {
      appendLines([
        { kind: 'accent', text: `${PROFILE.name} (@${PROFILE.handle})` },
        { kind: 'out', text: `Role      : ${PROFILE.headline}` },
        { kind: 'out', text: `College   : ${PROFILE.education.institution}` },
        { kind: 'out', text: `Location  : ${PROFILE.location.neighborhood}, ${PROFILE.location.city} (IST / Delhi UTC+5:30)` },
        { kind: 'out', text: `OS        : ${PROFILE.osSetup.primary} + ${PROFILE.osSetup.secondary}` },
        { kind: 'out', text: `Email     : ${PROFILE.email}` },
        { kind: 'accent', text: `Status    : ${PROFILE.availability}` },
      ]);
      return;
    }

    if (lower.startsWith('nmap')) {
      appendLines([
        { kind: 'accent', text: 'Starting Nmap 7.95 ( https://nmap.org ) at IST' },
        { kind: 'out', text: 'Nmap scan report for ebenezer-paul.sec (127.0.0.1)' },
        { kind: 'out', text: 'Host is up (0.00042s latency).' },
        { kind: 'out', text: 'PORT     STATE SERVICE         FOCUS_AREA' },
        { kind: 'out', text: '22/tcp   open  ssh-hardening   Kali Hyprland & Dual-Boot Ops' },
        { kind: 'out', text: '80/tcp   open  appsec-http     OWASP Top-10 / Burp Suite / FFUF' },
        { kind: 'out', text: '443/tcp  open  net-sec-tls     Wireshark / tshark / Wi-Fi Audit' },
        { kind: 'out', text: '514/udp  open  soc-syslog      Splunk / Wazuh / Sysmon Triage' },
        { kind: 'out', text: '8080/tcp open  dfir-forensics  Autopsy / Volatility / Malware Lab' },
        { kind: 'accent', text: 'Nmap done: 1 IP address (1 host up) — ready for Security Analyst internships.' },
      ]);
      return;
    }

    if (lower === 'cat skills.txt') {
      const out: Array<{ kind: TerminalLine['kind']; text: string }> = [
        { kind: 'accent', text: '# === EBENEZER PAUL G // CYBERSECURITY ARSENAL ===' },
      ];
      SKILL_GROUPS.forEach((group) => {
        out.push({ kind: 'accent', text: `\n[${group.category}]` });
        out.push({
          kind: 'out',
          text: '  ' + group.items.map((i) => i.name).join(' · '),
        });
      });
      appendLines(out);
      return;
    }

    if (lower === 'cat projects.json') {
      const payload = LAB_PROJECTS.map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        stack: p.stack,
      }));
      const formatted = JSON.stringify(payload, null, 2).split('\n');
      appendLines(formatted.map((line) => ({ kind: 'out', text: line })));
      return;
    }

    if (lower === 'uname -a') {
      appendLines([
        {
          kind: 'out',
          text: 'Linux kali-hyprland 6.11.2-kali-amd64 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux (Dual-Boot: Windows 11)',
        },
      ]);
      return;
    }

    if (lower === 'theme light' || lower === 'theme dark') {
      const next = lower.endsWith('light') ? 'light' : 'dark';
      onToggleTheme(next);
      appendLines([{ kind: 'accent', text: `Theme switched to '${next}'.` }]);
      return;
    }

    if (lower === 'jazz on' || lower === 'jazz off') {
      const wantOn = lower.endsWith('on');
      if (wantOn !== jazzOn) onToggleJazz();
      appendLines([{ kind: 'accent', text: `Ambient lo-fi jazz ${wantOn ? 'enabled' : 'muted'}.` }]);
      return;
    }

    if (lower === 'clear') {
      setLines([]);
      return;
    }

    if (lower === 'exit') {
      soundEngine.playDrawerToggle(false);
      setIsOpen(false);
      return;
    }

    appendLines([
      { kind: 'error', text: `zsh: command not found: ${cmd}. Try 'help'.` },
    ]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    soundEngine.playKeystroke();
    if (e.key === 'Enter') {
      executeCommand(input);
      setInput('');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length > 0) {
        const nextIdx = Math.min(histIdx + 1, history.length - 1);
        setHistIdx(nextIdx);
        setInput(history[nextIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx > 0) {
        const nextIdx = histIdx - 1;
        setHistIdx(nextIdx);
        setInput(history[nextIdx]);
      } else {
        setHistIdx(-1);
        setInput('');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const match = AVAILABLE_COMMANDS.find((c) => c.startsWith(input.toLowerCase()));
      if (match) setInput(match);
    }
  };

  const toggleDrawer = () => {
    const next = !isOpen;
    soundEngine.playDrawerToggle(next);
    setIsOpen(next);
  };

  return (
    <div className="footer-dock-wrap">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="terminal-drawer"
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          >
            <div className="terminal-drawer-header">
              <div className="terminal-title">
                <span className="term-dot red" />
                <span className="term-dot amber" />
                <span className="term-dot green" />
                <span>ebenezer@kali-hyprland: ~/portfolio</span>
              </div>
              <div className="terminal-quick-chips">
                {['whoami', 'nmap', 'cat skills.txt', 'cat projects.json'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="term-chip hoverable"
                    onClick={() => {
                      soundEngine.playClick();
                      executeCommand(chip);
                    }}
                  >
                    {chip}
                  </button>
                ))}
                <button
                  type="button"
                  className="term-close hoverable"
                  onClick={toggleDrawer}
                  aria-label="Close terminal drawer"
                >
                  <ChevronDown size={16} />
                </button>
              </div>
            </div>

            <div className="terminal-body" ref={scrollRef}>
              {lines.map((line) => (
                <pre key={line.id} className={`term-line is-${line.kind}`}>
                  {line.text}
                </pre>
              ))}
            </div>

            <div className="terminal-input-row">
              <span className="term-prompt">ebenezer@kali:~$</span>
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a command (help, whoami, nmap, cat skills.txt, cat projects.json)..."
                aria-label="Terminal command input"
                spellCheck={false}
                autoComplete="off"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pierre.io-inspired Persistent Footer Bar */}
      <footer className="site-footer">
        <div className="footer-socials">
          <ZoopText href={PROFILE.github} external>
            GitHub
          </ZoopText>
          <ZoopText href={PROFILE.linkedin} external>
            LinkedIn
          </ZoopText>
          <ZoopText href={`mailto:${PROFILE.email}`}>Email</ZoopText>
          <span className="footer-sep">·</span>
          <span className="footer-meta-text">
            {PROFILE.location.neighborhood}, {PROFILE.location.city}
          </span>
        </div>

        <div className="footer-controls">
          <button
            type="button"
            className={`footer-pill hoverable ${jazzOn ? 'is-active' : ''}`}
            onClick={() => {
              soundEngine.playClick();
              onToggleJazz();
            }}
            onMouseEnter={() => soundEngine.playHover()}
            title="Toggle low-volume ambient jazz"
          >
            <Disc3 size={14} className={jazzOn ? 'spin-slow' : ''} />
            <span>{jazzOn ? 'Lo-Fi Jazz: ON' : 'Lo-Fi Jazz'}</span>
            {jazzOn && (
              <span className="waveform" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </span>
            )}
          </button>

          <button
            type="button"
            className={`footer-pill hoverable ${sfxOn ? 'is-active' : ''}`}
            onClick={() => {
              onToggleSfx();
            }}
            onMouseEnter={() => soundEngine.playHover()}
            title="Toggle UI interaction sound effects"
          >
            {sfxOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>SFX: {sfxOn ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            className={`footer-pill terminal-trigger hoverable ${isOpen ? 'is-active' : ''}`}
            onClick={toggleDrawer}
            onMouseEnter={() => soundEngine.playHover()}
          >
            <Terminal size={14} />
            <span>Terminal</span>
            {isOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>
      </footer>
    </div>
  );
};
