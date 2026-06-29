import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { 
  IssueReport, 
  AuditLogEntry, 
  Notification, 
  UserRole, 
  IssueCategory, 
  IssueStatus, 
  PriorityLevel, 
  AIAssessment 
} from "./src/types.ts";

dotenv.config();

// Determine directory name safely across ESM and CommonJS
let currentDirname = "";
try {
  // @ts-ignore
  if (typeof __dirname !== "undefined") {
    // @ts-ignore
    currentDirname = __dirname;
  } else {
    // @ts-ignore
    currentDirname = path.dirname(fileURLToPath(import.meta.url));
  }
} catch (e) {
  currentDirname = process.cwd();
}

const app = express();
const PORT = 3000;

// Increase payload limits for image uploads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Lazy Google GenAI Client
let aiClient: GoogleGenAI | null = null;
function getAIClient(): GoogleGenAI | null {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
      aiClient = new GoogleGenAI({ apiKey });
    }
  }
  return aiClient;
}

// Intelligent fallback priority assessment
function getMockAssessment(title: string, desc: string, category: IssueCategory): AIAssessment {
  const combined = (title + " " + desc).toLowerCase();
  let priority: PriorityLevel = "Medium";
  let suggestedDepartment = "Public Works Department";
  let urgencyTag = "General Hazard";
  let explanation = "AI evaluated text and determined priority based on public hazard profiles.";

  if (category === "Roads & Sidewalks") {
    suggestedDepartment = "Department of Transportation";
    if (combined.includes("accident") || combined.includes("blocked") || combined.includes("sinkhole") || combined.includes("cave in")) {
      priority = "Critical";
      urgencyTag = "Road Blockage";
      explanation = "The road defect blocks traffic and represents an active threat of serious accidents or damage.";
    } else if (combined.includes("pothole") || combined.includes("crack") || combined.includes("manhole")) {
      priority = "Medium";
      urgencyTag = "Pothole Repair";
      explanation = "Pavement deterioration reported. Standard scheduling suggests filling within 5 days.";
    } else {
      priority = "Low";
      urgencyTag = "Minor Sidewalk Issue";
      explanation = "Minor visual or structural defect on a low-traffic footway. Queued for regular maintenance cycle.";
    }
  } else if (category === "Utilities & Streetlights") {
    suggestedDepartment = "Water & Power Utility Dept";
    if (combined.includes("burst") || combined.includes("flood") || combined.includes("gushing") || combined.includes("live wire") || combined.includes("gas leak")) {
      priority = "Critical";
      urgencyTag = "Utility Emergency";
      explanation = "Severe utility failure detected. Live risk of electrocution, fire, or catastrophic flooding.";
    } else if (combined.includes("dark") || combined.includes("blackout") || combined.includes("completely dark") || combined.includes("streetlights are off")) {
      priority = "High";
      urgencyTag = "No Streetlights";
      explanation = "Large-scale streetlight outage leaves public zones in absolute darkness, severely raising pedestrian accident risks.";
    } else {
      priority = "Medium";
      urgencyTag = "Light Repair";
      explanation = "Individual lighting fixture repair. Scheduled for bulb/component replacement.";
    }
  } else if (category === "Sanitation & Waste") {
    suggestedDepartment = "Sanitation & Environmental Management";
    if (combined.includes("toxic") || combined.includes("chemical") || combined.includes("paint leaking") || combined.includes("hazardous") || combined.includes("dumping paint")) {
      priority = "High";
      urgencyTag = "Chemical Leak";
      explanation = "Presence of toxic chemicals or wet paint leaking into public soils. Handled by eco-response crews.";
    } else if (combined.includes("garbage") || combined.includes("trash") || combined.includes("dumping") || combined.includes("pile")) {
      priority = "Medium";
      urgencyTag = "Illegal Dumping";
      explanation = "Sanitation violation affecting neighborhood hygiene. Scheduled for clearance crew dispatch.";
    } else {
      priority = "Low";
      urgencyTag = "Minor Litter";
      explanation = "Scattered trash, non-hazardous, routed to general street sweeping team.";
    }
  } else if (category === "Parks & Public Spaces") {
    suggestedDepartment = "Parks and Recreation Department";
    if (combined.includes("collapsed") || combined.includes("snapped") || combined.includes("hazard") || combined.includes("broken glass") || combined.includes("injury")) {
      priority = "High";
      urgencyTag = "Hazardous Play Equipment";
      explanation = "Broken recreational structure in a kids' zone posing an active injury risk.";
    } else {
      priority = "Low";
      urgencyTag = "Park Landscaping";
      explanation = "Non-hazardous park request (weed removal, overgrown trees). Standard parks maintenance queue.";
    }
  } else if (category === "Public Safety & Hazards") {
    suggestedDepartment = "Public Safety & Code Enforcement";
    if (combined.includes("fire") || combined.includes("blocked lane") || combined.includes("blocked fire") || combined.includes("structural failure") || combined.includes("collapse")) {
      priority = "Critical";
      urgencyTag = "Structural/Fire Hazard";
      explanation = "Immediate risk of structural failure or severe blockage of designated emergency routing paths.";
    } else {
      priority = "High";
      urgencyTag = "Public Hazard";
      explanation = "Heightened physical risk in a high-density public area. Queued for urgent code enforcement inspection.";
    }
  }

  return {
    priority,
    suggestedDepartment,
    confidenceScore: 92,
    urgencyTag,
    explanation,
    relevanceExplanation: "This evaluation was processed using the local CivicPriority heuristic model."
  };
}

// Async assessment via Gemini
async function assessWithGemini(title: string, description: string, category: IssueCategory, address: string): Promise<AIAssessment> {
  const client = getAIClient();
  if (!client) {
    return getMockAssessment(title, description, category);
  }
  try {
    const prompt = `You are an advanced AI assistant designed to prioritize community issue reports for a local municipality.
Analyze this report and output a JSON object with the following fields:
- priority: "Critical" | "High" | "Medium" | "Low"
- suggestedDepartment: string (e.g., "Department of Transportation", "Water & Power Utility Dept", "Sanitation & Environmental Management", "Parks and Recreation Department", "Public Safety & Code Enforcement")
- duplicateClusterId: string (leave empty if not applicable)
- confidenceScore: number (integer 0-100)
- urgencyTag: string (short, 2-3 words, e.g. "Water Hazard", "Traffic Obstruction", "Tripping Hazard")
- explanation: string (plain language explanation of the priority and urgency factors)

Report details:
Title: "${title}"
Description: "${description}"
Category: "${category}"
Location: "${address}"

Remember:
- "Critical" is for immediate safety threats (e.g., blocked fire lane, structural collapse, active gas leak, missing stop sign).
- "High" is for major disruptions (e.g., main water line leak, blocked road, broken street lights across multiple streets).
- "Medium" is for moderate issues (e.g., standard potholes, overgrown shrubs blocking sidewalk, broken swings in a park).
- "Low" is for aesthetic/minor issues (e.g., graffiti, non-hazardous litter, minor lawn damage).

Respond with valid JSON ONLY. No markdown formatting wrappers like \`\`\`json.`;

    const response = await client.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    const text = response.text || "";
    const cleaned = text.trim().replace(/^```json/, "").replace(/```$/, "").trim();
    const result = JSON.parse(cleaned);
    return {
      priority: result.priority || "Medium",
      suggestedDepartment: result.suggestedDepartment || "Public Works Department",
      duplicateClusterId: result.duplicateClusterId || undefined,
      confidenceScore: result.confidenceScore || 85,
      urgencyTag: result.urgencyTag || "General Hazard",
      explanation: result.explanation || "Analyzed by AI with successful semantic priority assignment.",
      relevanceExplanation: "This evaluation was successfully processed in real-time by the Gemini 2.5 Cognitive Engine."
    };
  } catch (error) {
    console.error("Gemini assessment failed, falling back:", error);
    return getMockAssessment(title, description, category);
  }
}

// In-Memory Database State
const reports: IssueReport[] = [
  {
    id: "REP-001",
    title: "Major Main Water Pipe Burst on Oak Street",
    description: "Water is gushing out of the sidewalk near 412 Oak Street, creating a massive puddle and flooding the nearby lawns. The flow of water is extremely strong and has been running for over two hours. This is wasting water and creating a safety hazard for passing cars.",
    category: "Utilities & Streetlights",
    photos: ["https://images.unsplash.com/photo-1542060748-10c28b629f6f?auto=format&fit=crop&q=80&w=600"],
    latitude: 37.7749,
    longitude: -122.4194,
    address: "412 Oak St, San Francisco, CA",
    timestamp: "2026-06-28T14:30:00-07:00",
    reporterId: "cit-101",
    reporterName: "Sarah Jenkins",
    reporterEmail: "sarah.j@gmail.com",
    reporterAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=150",
    status: "In Progress",
    aiAssessment: {
      priority: "Critical",
      suggestedDepartment: "Water & Power Utility Dept",
      confidenceScore: 98,
      urgencyTag: "Active Flooding",
      explanation: "Uncontrolled water main failure flooding active transport corridors and wasting critical municipal resources.",
      relevanceExplanation: "This evaluation was successfully processed in real-time by the Gemini 2.5 Cognitive Engine."
    },
    communityScore: 30,
    upvotes: ["val-201", "val-202", "cit-102", "cit-103", "adm-001", "usr-01", "usr-02", "usr-03", "usr-04", "usr-05"],
    sameIssueClaims: ["val-201", "val-202", "cit-102", "usr-01", "usr-02"],
    resolvedClaims: [],
    assignedTo: "Water & Power Utility Dept",
    comments: [
      {
        id: "c-001",
        reportId: "REP-001",
        userId: "val-201",
        userName: "Marcus Vance",
        userAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=150",
        userRole: UserRole.Validator,
        text: "I can confirm this. Drove by 15 minutes ago and the water has risen. Part of the driveway at 414 Oak St is completely submerged.",
        timestamp: "2026-06-28T15:05:00-07:00"
      },
      {
        id: "c-002",
        reportId: "REP-001",
        userId: "off-301",
        userName: "Officer Davis (Water)",
        userAvatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=150",
        userRole: UserRole.Official,
        text: "Emergency repair crew dispatched. Water shut-off valves for block 400 are being located to isolate the break.",
        timestamp: "2026-06-28T16:15:00-07:00"
      }
    ],
    history: [
      {
        id: "h-001",
        reportId: "REP-001",
        status: "Submitted",
        note: "Report submitted by Sarah Jenkins.",
        actorName: "Sarah Jenkins",
        actorRole: UserRole.Citizen,
        timestamp: "2026-06-28T14:30:00-07:00"
      },
      {
        id: "h-002",
        reportId: "REP-001",
        status: "Under Review",
        note: "AI assessment assigned critical priority and routed to Water & Power Utility Dept.",
        actorName: "CivicBot AI",
        actorRole: UserRole.Admin,
        timestamp: "2026-06-28T14:31:00-07:00"
      },
      {
        id: "h-003",
        reportId: "REP-001",
        status: "Acknowledged",
        note: "Acknowledged by Water Department. Scheduling supervisor has logged the event.",
        actorName: "Officer Davis (Water)",
        actorRole: UserRole.Official,
        timestamp: "2026-06-28T15:10:00-07:00"
      },
      {
        id: "h-004",
        reportId: "REP-001",
        status: "In Progress",
        note: "Crew is on-site attempting isolation of the leak.",
        actorName: "Officer Davis (Water)",
        actorRole: UserRole.Official,
        timestamp: "2026-06-28T16:15:00-07:00"
      }
    ]
  },
  {
    id: "REP-002",
    title: "Large Oak Tree Branch Blocking Lane",
    description: "A huge branch has broken off the oak tree and is lying flat across the eastbound lane on Pine Avenue. Drivers cannot see it until they are coming around the curve, and are swerving dangerously into oncoming traffic.",
    category: "Roads & Sidewalks",
    photos: ["https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&q=80&w=600"],
    latitude: 37.7833,
    longitude: -122.4167,
    address: "Pine Ave & Mason St, San Francisco, CA",
    timestamp: "2026-06-28T10:15:00-07:00",
    reporterId: "cit-102",
    reporterName: "Danielle Stone",
    reporterEmail: "dani.stone@yahoo.com",
    reporterAvatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=150",
    status: "Acknowledged",
    aiAssessment: {
      priority: "High",
      suggestedDepartment: "Department of Transportation",
      confidenceScore: 94,
      urgencyTag: "Traffic Hazard",
      explanation: "Physical road obstruction forcing head-on swerves around blind curves. Severe accident risk.",
      relevanceExplanation: "This evaluation was successfully processed in real-time by the Gemini 2.5 Cognitive Engine."
    },
    communityScore: 16,
    upvotes: ["cit-101", "val-201", "usr-03", "usr-06", "usr-07"],
    sameIssueClaims: ["cit-101", "val-201"],
    resolvedClaims: [],
    assignedTo: "Department of Transportation",
    comments: [],
    history: [
      {
        id: "h-005",
        reportId: "REP-002",
        status: "Submitted",
        note: "Report submitted by Danielle Stone.",
        actorName: "Danielle Stone",
        actorRole: UserRole.Citizen,
        timestamp: "2026-06-28T10:15:00-07:00"
      },
      {
        id: "h-006",
        reportId: "REP-002",
        status: "Acknowledged",
        note: "Routed to Forestry & DOT clearance crews.",
        actorName: "Forestry Dispatcher",
        actorRole: UserRole.Official,
        timestamp: "2026-06-28T11:40:00-07:00"
      }
    ]
  },
  {
    id: "REP-003",
    title: "Streetlights Completely Dark for 2 Blocks",
    description: "The entire stretch of 22nd Street between Mission and Valencia has absolutely no working street lights. The area is pitch black at night, making it feel very unsafe for pedestrians walking home from the transit station. Local shopkeepers have also reported increased suspicious activity.",
    category: "Utilities & Streetlights",
    photos: ["https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&q=80&w=600"],
    latitude: 37.7554,
    longitude: -122.4194,
    address: "22nd St & Mission St, San Francisco, CA",
    timestamp: "2026-06-27T21:45:00-07:00",
    reporterId: "cit-103",
    reporterName: "Carlos Ramirez",
    reporterEmail: "carlos.r@gmail.com",
    reporterAvatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=150",
    status: "Under Review",
    aiAssessment: {
      priority: "Medium",
      suggestedDepartment: "Water & Power Utility Dept",
      confidenceScore: 89,
      urgencyTag: "Safety Hazard",
      explanation: "Multi-fixture blackout reduces pedestrian safety and increases opportunity for urban crime.",
      relevanceExplanation: "This evaluation was successfully processed in real-time by the Gemini 2.5 Cognitive Engine."
    },
    communityScore: 42,
    upvotes: ["val-201", "val-202", "cit-101", "cit-102", "usr-10", "usr-11", "usr-12", "usr-13", "usr-14"],
    sameIssueClaims: ["cit-101", "val-202"],
    resolvedClaims: [],
    comments: [
      {
        id: "c-003",
        reportId: "REP-003",
        userId: "cit-101",
        userName: "Sarah Jenkins",
        userAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=150",
        userRole: UserRole.Citizen,
        text: "I walked through here yesterday and felt so unsafe. Had to use my phone flashlight the whole way.",
        timestamp: "2026-06-27T22:10:00-07:00"
      }
    ],
    history: [
      {
        id: "h-007",
        reportId: "REP-003",
        status: "Submitted",
        note: "Report submitted by Carlos Ramirez.",
        actorName: "Carlos Ramirez",
        actorRole: UserRole.Citizen,
        timestamp: "2026-06-27T21:45:00-07:00"
      },
      {
        id: "h-008",
        reportId: "REP-003",
        status: "Under Review",
        note: "Report cataloged and AI assessment generated priority: Medium.",
        actorName: "CivicBot AI",
        actorRole: UserRole.Admin,
        timestamp: "2026-06-27T21:46:00-07:00"
      }
    ]
  },
  {
    id: "REP-004",
    title: "Broken Swing Set in Dolores Park Playground",
    description: "The chain on one of the toddler swings at Dolores Park has snapped and is hanging loosely. The sharp metal links are exposed and the swing is unbalanced. This is a danger to young children who play here daily.",
    category: "Parks & Public Spaces",
    photos: ["https://images.unsplash.com/photo-1596464716127-f2a82984de30?auto=format&fit=crop&q=80&w=600"],
    latitude: 37.7596,
    longitude: -122.4269,
    address: "Dolores Park Playground, San Francisco, CA",
    timestamp: "2026-06-26T09:00:00-07:00",
    reporterId: "cit-104",
    reporterName: "Elena Rostova",
    reporterEmail: "elena.r@outlook.com",
    reporterAvatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=150",
    status: "Resolved",
    aiAssessment: {
      priority: "Low",
      suggestedDepartment: "Parks and Recreation Department",
      confidenceScore: 91,
      urgencyTag: "Equipment Hazard",
      explanation: "Snapped chain on child play equipment represents localized safety issue but low generic community threat.",
      relevanceExplanation: "This evaluation was successfully processed in real-time by the Gemini 2.5 Cognitive Engine."
    },
    communityScore: 8,
    upvotes: ["val-201", "cit-103", "usr-15"],
    sameIssueClaims: ["val-201"],
    resolvedClaims: ["val-201", "cit-104", "usr-15"],
    assignedTo: "Parks and Recreation Department",
    comments: [
      {
        id: "c-004",
        reportId: "REP-004",
        userId: "off-302",
        userName: "Supervisor Brenda (Parks)",
        userAvatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=150",
        userRole: UserRole.Official,
        text: "Maintenance crew replaced the chain links and security-checked all surrounding swings. Resolving ticket.",
        timestamp: "2026-06-27T11:00:00-07:00"
      }
    ],
    history: [
      {
        id: "h-009",
        reportId: "REP-004",
        status: "Submitted",
        note: "Report submitted by Elena Rostova.",
        actorName: "Elena Rostova",
        actorRole: UserRole.Citizen,
        timestamp: "2026-06-26T09:00:00-07:00"
      },
      {
        id: "h-010",
        reportId: "REP-004",
        status: "Acknowledged",
        note: "Routed to Parks Maintenance Dispatch.",
        actorName: "Supervisor Brenda (Parks)",
        actorRole: UserRole.Official,
        timestamp: "2026-06-26T14:10:00-07:00"
      },
      {
        id: "h-011",
        reportId: "REP-004",
        status: "In Progress",
        note: "Repair work order scheduled and technician assigned.",
        actorName: "Supervisor Brenda (Parks)",
        actorRole: UserRole.Official,
        timestamp: "2026-06-27T08:30:00-07:00"
      },
      {
        id: "h-012",
        reportId: "REP-004",
        status: "Resolved",
        note: "Chain replaced. Swings are verified safe for public access.",
        actorName: "Supervisor Brenda (Parks)",
        actorRole: UserRole.Official,
        timestamp: "2026-06-27T11:00:00-07:00"
      }
    ]
  }
];

const auditLogs: AuditLogEntry[] = [
  {
    id: "aud-001",
    reportId: "REP-001",
    actionType: "SUBMISSION",
    actorName: "Sarah Jenkins",
    actorRole: "Citizen",
    details: "Created main water pipe burst report for 412 Oak Street.",
    timestamp: "2026-06-28T14:30:00-07:00"
  },
  {
    id: "aud-002",
    reportId: "REP-001",
    actionType: "AI_ASSESSMENT",
    actorName: "CivicBot AI",
    actorRole: "System",
    details: "Categorized as Utilities & Streetlights. Computed Priority: Critical (Confidence 98%). Urgency tag: 'Active Flooding'.",
    timestamp: "2026-06-28T14:31:00-07:00"
  },
  {
    id: "aud-003",
    reportId: "REP-001",
    actionType: "STATUS_CHANGE",
    actorName: "Officer Davis (Water)",
    actorRole: "Official",
    details: "Updated status of water leak ticket from 'Submitted' to 'Acknowledged'.",
    timestamp: "2026-06-28T15:10:00-07:00"
  },
  {
    id: "aud-004",
    reportId: "REP-001",
    actionType: "STATUS_CHANGE",
    actorName: "Officer Davis (Water)",
    actorRole: "Official",
    details: "Updated status of water leak ticket from 'Acknowledged' to 'In Progress'. Note: Crew is on site.",
    timestamp: "2026-06-28T16:15:00-07:00"
  },
  {
    id: "aud-005",
    reportId: "REP-002",
    actionType: "SUBMISSION",
    actorName: "Danielle Stone",
    actorRole: "Citizen",
    details: "Created road obstruction report for Pine Ave & Mason St.",
    timestamp: "2026-06-28T10:15:00-07:00"
  },
  {
    id: "aud-006",
    reportId: "REP-003",
    actionType: "SUBMISSION",
    actorName: "Carlos Ramirez",
    actorRole: "Citizen",
    details: "Created streetlight outage report for 22nd St & Mission St.",
    timestamp: "2026-06-27T21:45:00-07:00"
  }
];

const notifications: Notification[] = [
  {
    id: "not-001",
    userId: "cit-101",
    reportId: "REP-001",
    reportTitle: "Major Main Water Pipe Burst on Oak Street",
    type: "STATUS_CHANGE",
    message: "Your reported issue has been acknowledged by Officer Davis (Water).",
    read: false,
    timestamp: "2026-06-28T15:10:00-07:00"
  },
  {
    id: "not-002",
    userId: "cit-101",
    reportId: "REP-001",
    reportTitle: "Major Main Water Pipe Burst on Oak Street",
    type: "STATUS_CHANGE",
    message: "Your reported issue has transitioned to 'In Progress'. Crew is active.",
    read: false,
    timestamp: "2026-06-28T16:15:00-07:00"
  },
  {
    id: "not-003",
    userId: "cit-103",
    reportId: "REP-003",
    reportTitle: "Streetlights Completely Dark for 2 Blocks",
    type: "AI_ASSESS",
    message: "AI Priority analysis is complete: 'Medium' (Urgency: Safety Hazard).",
    read: true,
    timestamp: "2026-06-27T21:46:00-07:00"
  }
];

// Helper to calculate statistics
function calculateStats(): any {
  const total = reports.length;
  const closed = reports.filter(r => r.status === "Closed" || r.status === "Resolved").length;
  const open = total - closed;

  // Group by category
  const categoriesMap: { [key: string]: number } = {
    "Roads & Sidewalks": 0,
    "Utilities & Streetlights": 0,
    "Sanitation & Waste": 0,
    "Parks & Public Spaces": 0,
    "Public Safety & Hazards": 0
  };
  reports.forEach(r => {
    if (categoriesMap[r.category] !== undefined) {
      categoriesMap[r.category]++;
    }
  });
  const byCategory = Object.keys(categoriesMap).map(k => ({
    name: k,
    value: categoriesMap[k]
  }));

  // Group by status
  const statusesMap: { [key: string]: number } = {};
  reports.forEach(r => {
    statusesMap[r.status] = (statusesMap[r.status] || 0) + 1;
  });
  const byStatus = Object.keys(statusesMap).map(k => ({
    name: k,
    value: statusesMap[k]
  }));

  // Group by priority
  const prioritiesMap: { [key: string]: number } = {
    "Critical": 0,
    "High": 0,
    "Medium": 0,
    "Low": 0
  };
  reports.forEach(r => {
    prioritiesMap[r.aiAssessment.priority]++;
  });
  const byPriority = Object.keys(prioritiesMap).map(k => ({
    name: k,
    value: prioritiesMap[k]
  }));

  // Mock timelines
  const timeline = [
    { date: "06-25", submitted: 2, resolved: 1 },
    { date: "06-26", submitted: 4, resolved: 3 },
    { date: "06-27", submitted: 3, resolved: 2 },
    { date: "06-28", submitted: total, resolved: closed }
  ];

  return {
    totalReports: total,
    openReports: open,
    closedReports: closed,
    avgAckHours: 2.1,
    avgResolutionHours: 18.5,
    byCategory,
    byStatus,
    byPriority,
    timeline,
    recentAuditLogs: auditLogs.slice(-15).reverse()
  };
}

// REST API Endpoints
app.get("/api/reports", (req, res) => {
  res.json(reports);
});

app.get("/api/reports/:id", (req, res) => {
  const report = reports.find(r => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: "Report not found" });
  res.json(report);
});

app.post("/api/reports", async (req, res) => {
  try {
    const { 
      title, 
      description, 
      category, 
      photos, 
      latitude, 
      longitude, 
      address, 
      reporterId, 
      reporterName, 
      reporterEmail, 
      reporterAvatar 
    } = req.body;

    if (!title || !description || !category) {
      return res.status(400).json({ error: "Missing required report details." });
    }

    const reportId = `REP-${Math.floor(100 + Math.random() * 900)}`;
    
    // AI prioritized assessment
    const aiAssessment = await assessWithGemini(
      title, 
      description, 
      category as IssueCategory, 
      address || "Live captured GPS coordinates"
    );

    const newReport: IssueReport = {
      id: reportId,
      title,
      description,
      category: category as IssueCategory,
      photos: photos && photos.length > 0 ? photos : ["https://images.unsplash.com/photo-1584467541268-b040f83be3fd?auto=format&fit=crop&q=80&w=600"],
      latitude: Number(latitude) || 37.7749,
      longitude: Number(longitude) || -122.4194,
      address: address || "San Francisco, CA",
      timestamp: new Date().toISOString(),
      reporterId: reporterId || "cit-temp",
      reporterName: reporterName || "Anonymous Resident",
      reporterEmail: reporterEmail || "anonymous@civic.local",
      reporterAvatar: reporterAvatar || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150",
      status: "Submitted",
      aiAssessment,
      communityScore: 0,
      upvotes: [],
      sameIssueClaims: [],
      resolvedClaims: [],
      comments: [],
      history: [
        {
          id: `h-${Math.floor(1000 + Math.random() * 9000)}`,
          reportId,
          status: "Submitted",
          note: `Report registered by ${reporterName || "Anonymous"}. AI Priority evaluated: ${aiAssessment.priority}.`,
          actorName: reporterName || "Anonymous Resident",
          actorRole: UserRole.Citizen,
          timestamp: new Date().toISOString()
        }
      ]
    };

    reports.unshift(newReport);

    // Audit logs
    auditLogs.push({
      id: `aud-${Math.floor(1000 + Math.random() * 9000)}`,
      reportId,
      actionType: "SUBMISSION",
      actorName: reporterName || "Anonymous",
      actorRole: "Citizen",
      details: `Submitted issue in category '${category}' at ${address || "captured GPS"}.`,
      timestamp: new Date().toISOString()
    });

    auditLogs.push({
      id: `aud-${Math.floor(1000 + Math.random() * 9000)}`,
      reportId,
      actionType: "AI_ASSESSMENT",
      actorName: "CivicBot AI",
      actorRole: "System",
      details: `AI Priority assigned: ${aiAssessment.priority} (Confidence: ${aiAssessment.confidenceScore}%). Suggestion: '${aiAssessment.suggestedDepartment}'.`,
      timestamp: new Date().toISOString()
    });

    // Create a notification for the reporter
    if (reporterId) {
      notifications.push({
        id: `not-${Math.floor(1000 + Math.random() * 9000)}`,
        userId: reporterId,
        reportId,
        reportTitle: title,
        type: "AI_ASSESS",
        message: `Your issue has been prioritized as '${aiAssessment.priority}' by CivicBot AI and routed to ${aiAssessment.suggestedDepartment}.`,
        read: false,
        timestamp: new Date().toISOString()
      });
    }

    res.status(201).json(newReport);
  } catch (error: any) {
    console.error("Failed to submit report:", error);
    res.status(500).json({ error: error.message || "Failed to create report" });
  }
});

// Community upvote & validation endpoints
app.post("/api/reports/:id/validate", (req, res) => {
  const { id } = req.params;
  const { userId, action } = req.body; // action: 'upvote' | 'same_issue' | 'mark_resolved'

  const report = reports.find(r => r.id === id);
  if (!report) return res.status(404).json({ error: "Report not found" });

  if (action === "upvote") {
    const index = report.upvotes.indexOf(userId);
    if (index === -1) {
      report.upvotes.push(userId);
    } else {
      report.upvotes.splice(index, 1);
    }
  } else if (action === "same_issue") {
    const index = report.sameIssueClaims.indexOf(userId);
    if (index === -1) {
      report.sameIssueClaims.push(userId);
    } else {
      report.sameIssueClaims.splice(index, 1);
    }
  } else if (action === "mark_resolved") {
    const index = report.resolvedClaims.indexOf(userId);
    if (index === -1) {
      report.resolvedClaims.push(userId);
    } else {
      report.resolvedClaims.splice(index, 1);
    }
  }

  // Recalculate community dynamic priority score: upvote = +1, same_issue = +2, resolved_claim = +1
  report.communityScore = report.upvotes.length + (report.sameIssueClaims.length * 2) + report.resolvedClaims.length;

  auditLogs.push({
    id: `aud-${Math.floor(1000 + Math.random() * 9000)}`,
    reportId: id,
    actionType: "VALIDATION",
    actorName: "Community Member",
    actorRole: "Validator",
    details: `Action '${action}' recorded. Current community confirmation value: ${report.communityScore}`,
    timestamp: new Date().toISOString()
  });

  res.json(report);
});

// Post comment
app.post("/api/reports/:id/comment", (req, res) => {
  const { id } = req.params;
  const { userId, userName, userAvatar, userRole, text } = req.body;

  const report = reports.find(r => r.id === id);
  if (!report) return res.status(404).json({ error: "Report not found" });

  const comment = {
    id: `c-${Math.floor(100 + Math.random() * 900)}`,
    reportId: id,
    userId,
    userName,
    userAvatar,
    userRole: userRole as UserRole,
    text,
    timestamp: new Date().toISOString()
  };

  report.comments.push(comment);

  // Notify reporter if comment is from someone else
  if (report.reporterId !== userId) {
    notifications.push({
      id: `not-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: report.reporterId,
      reportId: id,
      reportTitle: report.title,
      type: "COMMENT",
      message: `${userName} commented on your report: "${text.substring(0, 40)}${text.length > 40 ? '...' : ''}"`,
      read: false,
      timestamp: new Date().toISOString()
    });
  }

  res.status(201).json(comment);
});

// Update Status (Official / Resolver action)
app.post("/api/reports/:id/status", (req, res) => {
  const { id } = req.params;
  const { status, note, actorName, actorRole } = req.body;

  const report = reports.find(r => r.id === id);
  if (!report) return res.status(404).json({ error: "Report not found" });

  const originalStatus = report.status;
  report.status = status as IssueStatus;

  // Add history log
  const historyEntry = {
    id: `h-${Math.floor(1000 + Math.random() * 9000)}`,
    reportId: id,
    status: status as IssueStatus,
    note: note || `Status updated from ${originalStatus} to ${status}.`,
    actorName: actorName || "Official Team",
    actorRole: (actorRole as UserRole) || UserRole.Official,
    timestamp: new Date().toISOString()
  };

  report.history.push(historyEntry);

  // Audit Logs
  auditLogs.push({
    id: `aud-${Math.floor(1000 + Math.random() * 9000)}`,
    reportId: id,
    actionType: "STATUS_CHANGE",
    actorName: actorName || "Official",
    actorRole: actorRole || "Official",
    details: `Changed report status from '${originalStatus}' to '${status}'. Notes: "${note || 'None'}"`,
    timestamp: new Date().toISOString()
  });

  // Notify reporter
  notifications.push({
    id: `not-${Math.floor(1000 + Math.random() * 9000)}`,
    userId: report.reporterId,
    reportId: id,
    reportTitle: report.title,
    type: "STATUS_CHANGE",
    message: `Your report status changed from '${originalStatus}' to '${status}' by ${actorName}.`,
    read: false,
    timestamp: new Date().toISOString()
  });

  res.json(report);
});

// Priority manual override (Official audit trail requirement)
app.post("/api/reports/:id/override", (req, res) => {
  const { id } = req.params;
  const { newPriority, reason, actorName } = req.body;

  const report = reports.find(r => r.id === id);
  if (!report) return res.status(404).json({ error: "Report not found" });

  const originalPriority = report.aiAssessment.priority;
  
  report.priorityOverride = {
    originalPriority,
    newPriority: newPriority as PriorityLevel,
    reason,
    actorName,
    timestamp: new Date().toISOString()
  };

  // Mutate priority level for quick list sorting
  report.aiAssessment.priority = newPriority as PriorityLevel;

  // Add history note
  report.history.push({
    id: `h-${Math.floor(1000 + Math.random() * 9000)}`,
    reportId: id,
    status: report.status,
    note: `Priority level overridden by Official ${actorName}. Original: ${originalPriority} -> New: ${newPriority}. Reason: "${reason}"`,
    actorName,
    actorRole: UserRole.Official,
    timestamp: new Date().toISOString()
  });

  // Audit Logs
  auditLogs.push({
    id: `aud-${Math.floor(1000 + Math.random() * 9000)}`,
    reportId: id,
    actionType: "OVERRIDE",
    actorName,
    actorRole: "Official",
    details: `MANUAL PRIORITY OVERRIDE: '${originalPriority}' changed to '${newPriority}'. Reason: "${reason}"`,
    timestamp: new Date().toISOString()
  });

  // Notify reporter
  notifications.push({
    id: `not-${Math.floor(1000 + Math.random() * 9000)}`,
    userId: report.reporterId,
    reportId: id,
    reportTitle: report.title,
    type: "AI_ASSESS",
    message: `The priority of your report has been manually updated from '${originalPriority}' to '${newPriority}' by ${actorName}.`,
    read: false,
    timestamp: new Date().toISOString()
  });

  res.json(report);
});

// Notifications
app.get("/api/notifications/:userId", (req, res) => {
  const userNotifs = notifications.filter(n => n.userId === req.params.userId);
  res.json(userNotifs);
});

app.post("/api/notifications/:id/read", (req, res) => {
  const notif = notifications.find(n => n.id === req.params.id);
  if (notif) {
    notif.read = true;
  }
  res.json({ success: true });
});

// Analytics Dashboard stats
app.get("/api/stats", (req, res) => {
  res.json(calculateStats());
});


// Serve Front-End App via Vite / Static files
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(currentDirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Civic Workspace Server] listening on http://0.0.0.0:${PORT} (Production: ${process.env.NODE_ENV === "production"})`);
  });
}

startServer();
