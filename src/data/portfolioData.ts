export interface LabProject {
  id: string;
  title: string;
  category: 'SOC / Blue Team' | 'Network & DFIR' | 'AppSec / Offensive' | 'System Hardening';
  featured?: boolean;
  year: string;
  summary: string;
  highlights: string[];
  stack: string[];
  link?: string;
}

export interface CoreDumpEntry {
  id: string;
  code: string;
  title: string;
  tag: string;
  readTime: string;
  excerpt: string;
  content: string[];
  commands: string[];
}

export interface SkillGroup {
  category: string;
  subtitle: string;
  items: Array<{
    name: string;
    role: string;
  }>;
}

export const PROFILE = {
  name: 'Ebenezer Paul G',
  handle: 'ebenezerpaul10',
  headline: 'Cybersecurity Student & Aspiring Security Analyst',
  tagline:
    'Defending networks, hunting anomalies in packets & logs, and breaking systems ethically to harden them.',
  location: {
    neighborhood: 'Singanallur',
    city: 'Coimbatore',
    code: 'CBE',
    timezone: 'Asia/Kolkata',
    tzLabel: 'IST (Delhi)',
  },
  education: {
    institution: 'Karunya Institute of Technology and Sciences',
    program: 'Cybersecurity Student',
    status: 'Hands-on Practitioner · Open to Internships & Entry-Level SOC Roles',
  },
  osSetup: {
    primary: 'Kali Linux (Hyprland Wayland)',
    secondary: 'Windows (Dual-Boot)',
  },
  certificationsNote:
    'No formal vendor certifications yet — prioritizing practical lab hours, packet forensics, SIEM rule tuning, and real tooling fluency.',
  availability: 'Available for Internships & Security Analyst Roles',
  email: 'ebenezerpaul787@gmail.com',
  github: 'https://github.com/ebenezerpaul10',
  linkedin: 'https://www.linkedin.com/in/ebenezer-paul-dev',
  focusAreas: [
    {
      code: '01',
      title: 'SOC / Blue Team & Threat Monitoring',
      desc: 'Log correlation, alert triage, Sysmon telemetry, Sigma detections, and incident escalation workflows.',
    },
    {
      code: '02',
      title: 'Network & Wi-Fi Security',
      desc: 'Packet inspection, protocol analysis, firewall policy tuning, and wireless/LAN attack surface auditing.',
    },
    {
      code: '03',
      title: 'Vulnerability Assessment & Pentesting',
      desc: 'Active enumeration, service fingerprinting, misconfiguration discovery, and structured remediation reporting.',
    },
    {
      code: '04',
      title: 'DFIR & Malware Analysis',
      desc: 'Memory & PCAP artifact extraction, process tree investigation, IOC enrichment, and timeline reconstruction.',
    },
    {
      code: '05',
      title: 'Application Security (AppSec)',
      desc: 'OWASP Top-10 traffic interception, auth/session testing, input validation checks, and secure coding hygiene.',
    },
  ],
};

// Note: Intentionally excludes class IoT repository per user instruction.
export const LAB_PROJECTS: LabProject[] = [
  {
    id: 'soc-siem-triage',
    title: 'SOC SIEM Alert Triage & Detection Lab',
    category: 'SOC / Blue Team',
    featured: true,
    year: '2026',
    summary:
      'Simulated enterprise detection pipeline ingesting Linux auth logs and Windows Sysmon events into Wazuh/Splunk to surface brute-force bursts, encoded PowerShell, and persistence attempts.',
    highlights: [
      'Authored custom correlation rules to separate benign admin noise from credential-stuffing spikes.',
      'Built repeatable L1 triage checklists mapping raw event IDs (4625, 4688, Sysmon 1/3) to MITRE ATT&CK techniques.',
      'Practiced end-to-end incident notes: scope, timeline, IOCs, and containment steps.',
    ],
    stack: ['Wazuh', 'Splunk', 'Sysmon', 'Suricata', 'Linux Logs'],
  },
  {
    id: 'pcap-threat-hunt',
    title: 'PCAP Threat Hunting & Traffic Forensics',
    category: 'Network & DFIR',
    featured: true,
    year: '2026',
    summary:
      'Deep packet capture investigation workflow isolating anomalous DNS query entropy, periodic C2 beaconing intervals, and unencrypted credential leaks across multi-host captures.',
    highlights: [
      'Used Wireshark display filters and tshark CLI pipelines to extract suspicious HTTP payloads and SMB transfers.',
      'Reconstructed attacker lateral movement timelines from SYN/ACK handshake anomalies and ARP spoofing bursts.',
      'Automated quick IOC summary extraction with Python & Tcpdump.',
    ],
    stack: ['Wireshark', 'tshark', 'Tcpdump', 'Python', 'Netcat'],
  },
  {
    id: 'owasp-appsec-recon',
    title: 'OWASP Top-10 Web Recon & Interception Lab',
    category: 'AppSec / Offensive',
    featured: true,
    year: '2026',
    summary:
      'Hands-on web security assessment environment focused on request tampering, broken access control (IDOR), SQL injection verification, and directory enumeration.',
    highlights: [
      'Intercepted and replayed JWT/session requests in Burp Suite Repeater & Intruder.',
      'Combined Gobuster and FFUF wordlists for endpoint discovery before manual parameter fuzzing.',
      'Documented proof-of-concept steps paired with input-validation and parameterized-query fixes.',
    ],
    stack: ['Burp Suite', 'FFUF', 'Gobuster', 'SQLMap', 'JavaScript'],
  },
  {
    id: 'kali-hyprland-workstation',
    title: 'Hardened Kali Hyprland + Dual-Boot Setup',
    category: 'System Hardening',
    featured: false,
    year: '2026',
    summary:
      'Daily-driver dual-boot security workstation running Kali Linux under the Hyprland Wayland compositor alongside Windows, tuned for fast keyboard-driven analysis and clean OS isolation.',
    highlights: [
      'Configured tiled terminal workspaces for simultaneous packet capture, recon, and documentation.',
      'Maintained strict firewall defaults, clean SSH key hygiene, and separated offensive/testing VMs.',
      'Automated environment bootstrap and dotfiles with Bash & Git.',
    ],
    stack: ['Kali Linux', 'Hyprland', 'Windows Dual-Boot', 'Bash', 'Git'],
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    category: 'Network & Recon',
    subtitle: 'Visibility from packet wire to open ports',
    items: [
      { name: 'Nmap', role: 'Host discovery, service & NSE script scanning' },
      { name: 'Wireshark', role: 'GUI deep packet inspection & stream carving' },
      { name: 'tshark', role: 'Scriptable CLI PCAP filtering & field extraction' },
      { name: 'Tcpdump', role: 'Lightweight raw traffic capture on Linux' },
      { name: 'Netcat', role: 'TCP/UDP probing, banner grabbing & listeners' },
      { name: 'Masscan', role: 'High-speed asynchronous port sweeps' },
    ],
  },
  {
    category: 'SOC, Blue Team & DFIR',
    subtitle: 'Detecting, triaging & investigating threats',
    items: [
      { name: 'Splunk', role: 'SPL log search, dashboards & alert correlation' },
      { name: 'Wazuh', role: 'Host-based telemetry, FIM & SIEM alerting' },
      { name: 'Suricata', role: 'Network IDS/IPS signature & EVE JSON logging' },
      { name: 'Snort', role: 'Packet-level intrusion rules & traffic matching' },
      { name: 'Sysmon', role: 'Granular Windows process & network telemetry' },
      { name: 'Autopsy', role: 'Disk image artifact recovery & timeline analysis' },
      { name: 'Volatility', role: 'RAM forensics, injected process & handle hunting' },
    ],
  },
  {
    category: 'Offensive & Web AppSec',
    subtitle: 'Understanding attacker craft to build stronger defense',
    items: [
      { name: 'Burp Suite', role: 'HTTP(S) proxy, Repeater & auth flow auditing' },
      { name: 'Metasploit', role: 'Controlled vulnerability validation in lab targets' },
      { name: 'Gobuster', role: 'Directory, vhost & DNS brute-force enumeration' },
      { name: 'FFUF', role: 'Fast web parameter & endpoint fuzzing' },
      { name: 'SQLMap', role: 'Automated SQL injection detection & verification' },
      { name: 'Hydra', role: 'Authentication resilience & lockout testing' },
      { name: 'John the Ripper', role: 'Password hash auditing & policy strength checks' },
    ],
  },
  {
    category: 'Systems & Scripting',
    subtitle: 'Automation, OS internals & tooling code',
    items: [
      { name: 'Kali Linux (Hyprland)', role: 'Primary Wayland tiling security environment' },
      { name: 'Windows', role: 'Dual-boot target testing & Sysmon/Event Log analysis' },
      { name: 'Python', role: 'Security automation, socket tools & log parsers' },
      { name: 'Bash', role: 'CLI pipelines, recon chaining & system hardening' },
      { name: 'C / C++', role: 'Low-level systems & memory concepts' },
      { name: 'JavaScript', role: 'Web mechanics, DOM security & frontend tooling' },
      { name: 'Git', role: 'Version-controlled workflows & lab documentation' },
    ],
  },
];

export const CORE_DUMP_ENTRIES: CoreDumpEntry[] = [
  {
    id: 'dns-beaconing-pcap',
    code: '0x01 // PCAP FORENSICS',
    title: 'Anatomizing a Suspicious PCAP: DNS Beaconing vs Normal Traffic',
    tag: 'Wireshark / tshark',
    readTime: '3 min read',
    excerpt:
      'How to spot periodic C2 callbacks and high-entropy subdomain tunneling inside noisy enterprise captures.',
    content: [
      'When triaging an unfamiliar packet capture, jumping straight into raw TCP payloads causes tunnel vision. Start from protocol hierarchy and endpoint conversations to establish baseline traffic.',
      'Normal DNS traffic is bursty and tied to browser or OS service activity. Suspicious DNS tunneling or C2 beaconing reveals itself through consistent inter-arrival intervals (e.g., every 60s +/- jitter), unusually long hex/base32 subdomain labels, and high NXDOMAIN or TXT record ratios.',
      'By piping tshark into quick frequency distributions, an analyst can isolate the top anomalous queried base domains in under 30 seconds before pivoting into host process telemetry.',
    ],
    commands: [
      'tshark -r capture.pcap -Y "dns.flags.response == 0" -T fields -e frame.time_relative -e ip.src -e dns.qry.name',
      'tshark -r capture.pcap -q -z conv,ip | head -n 20',
    ],
  },
  {
    id: 'soc-triage-playbook',
    code: '0x02 // SOC PLAYBOOK',
    title: 'L1 Alert Triage: Separating Brute-Force Noise from Compromise',
    tag: 'Splunk / Wazuh / Sysmon',
    readTime: '4 min read',
    excerpt:
      'A practical 4-step decision tree for turning noisy failed-login alerts into confident true-positive escalations.',
    content: [
      'Every internet-facing SSH or RDP port attracts automated scanners. A spike in Event ID 4625 or /var/log/auth.log failures alone is rarely a crisis — the pivot happens when failures immediately precede a single successful login (Event ID 4624 / Accepted password) from the same ASN or subnet.',
      'Step 1: Verify source IP reputation and whether the target account is valid or disabled. Step 2: Check a +/-15 minute window for a successful auth or MFA prompt.',
      'Step 3: Inspect child processes via Sysmon Event ID 1 (whoami, net user, encoded PowerShell) and outbound network connections (Sysmon Event ID 3). Step 4: Document timeline, isolate host if confirmed, and tune threshold rules.',
    ],
    commands: [
      'index=security EventCode=4625 | stats count by src_ip, TargetUserName | where count > 20',
      'grep -E "Failed|Accepted" /var/log/auth.log | tail -n 40',
    ],
  },
  {
    id: 'kali-hyprland-dualboot',
    code: '0x03 // WORKSTATION',
    title: 'Why I Run Kali Linux on Hyprland (With Windows Dual-Boot)',
    tag: 'Kali / Hyprland / Windows',
    readTime: '3 min read',
    excerpt:
      'Organizing a keyboard-first Wayland tiling environment for packet analysis, recon, and dual-OS lab testing.',
    content: [
      'During live lab investigations, overlapping floating windows slow you down. Hyprland’s dynamic tiling lets me keep Wireshark or Burp Suite on workspace 1, multi-pane tmux/Nmap terminals on workspace 2, and markdown incident notes on workspace 3 with instant keybind switching.',
      'Maintaining Windows on a separate dual-boot partition gives me hands-on familiarity with both sides of the enterprise landscape: Linux CLI tooling and native Windows Event Viewer, Sysmon telemetry, PowerShell behavior, and Registry artifacts.',
    ],
    commands: [
      'hyprctl workspaces -j | jq ".[].name"',
      'sudo ss -tunapl | grep LISTEN',
    ],
  },
  {
    id: 'nmap-firewall-logs',
    code: '0x04 // RECON & DETECTION',
    title: 'Nmap Scan Signatures: What Defenders Actually See in Logs',
    tag: 'Nmap / Suricata / Snort',
    readTime: '3 min read',
    excerpt:
      'Connecting offensive enumeration flags (-sS, -sV, -T4) directly to Suricata/Snort alert triggers.',
    content: [
      'Learning offensive tools makes you a sharper Blue Team analyst. Running default Nmap -sV or -T4 scans against a Suricata-monitored segment immediately illuminates how fast sequential SYN packets across high ports trip ET SCAN signatures.',
      'Understanding TCP half-open states, user-agent strings during NSE HTTP scripts, and timing templates bridges the gap between pentesting and SOC detection engineering.',
    ],
    commands: [
      'nmap -sS -sV -Pn --top-ports 100 10.10.10.0/24',
      'tail -f /var/log/suricata/fast.log | grep -i "SCAN"',
    ],
  },
];
