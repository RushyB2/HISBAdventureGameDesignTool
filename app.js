const DIRECTIONS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const OPPOSITE = { N: "S", NE: "SW", E: "W", SE: "NW", S: "N", SW: "NE", W: "E", NW: "SE" };
const STORAGE_KEY = "direction-map-builder-v2";

const defaultState = {
  meta: {
    title: "",
    projectName: ""
  },
  boxes: [],
  links: []
};

const sampleState = {
  boxes: [
    { id: "add-room", name: "ADD Room", x: 160, y: 88 },
    { id: "orchard", name: "ORCHARD", x: 600, y: 180 },
    { id: "forest", name: "Forest", x: 1010, y: 190 },
    { id: "castle", name: "CASTLE", x: 595, y: 490 },
    { id: "castle-room-1", name: "CASTLE\nRoom 1", x: 1000, y: 535 }
  ],
  links: [
    { id: "link-orchard-forest", from: "orchard", to: "forest", direction: "E" },
    { id: "link-orchard-castle", from: "orchard", to: "castle", direction: "S" },
    { id: "link-castle-room", from: "castle", to: "castle-room-1", direction: "E" }
  ]
};

const state = loadState();
let selectedBoxId = state.boxes[0]?.id ?? null;
let selectedLinkId = null;
let connectDraft = null;
let connectMode = false;
let drag = null;
let linkDrag = null;
let toastTimer = null;

const board = document.querySelector("#board");
const boxLayer = document.querySelector("#boxLayer");
const linkLayer = document.querySelector("#linkLayer");
const addBoxButton = document.querySelector("#addBoxButton");
const connectModeButton = document.querySelector("#connectModeButton");
const resetButton = document.querySelector("#resetButton");
const mapTitleInput = document.querySelector("#mapTitleInput");
const projectNameInput = document.querySelector("#projectNameInput");
const printTitle = document.querySelector("#printTitle");
const printProject = document.querySelector("#printProject");
const boxNameInput = document.querySelector("#boxNameInput");
const renameBoxButton = document.querySelector("#renameBoxButton");
const deleteBoxButton = document.querySelector("#deleteBoxButton");
const linkFromSelect = document.querySelector("#linkFromSelect");
const linkDirectionSelect = document.querySelector("#linkDirectionSelect");
const linkToSelect = document.querySelector("#linkToSelect");
const applyLinkButton = document.querySelector("#applyLinkButton");
const deleteLinkButton = document.querySelector("#deleteLinkButton");
const exportButton = document.querySelector("#exportButton");
const importButton = document.querySelector("#importButton");
const printButton = document.querySelector("#printButton");
const importFileInput = document.querySelector("#importFileInput");
const modeLabel = document.querySelector("#modeLabel");
const statusText = document.querySelector("#statusText");
const mapViewButton = document.querySelector("#mapViewButton");
const codeViewButton = document.querySelector("#codeViewButton");
const codeView = document.querySelector("#codeView");
const vbCodeOutput = document.querySelector("#vbCodeOutput");
const copyCodeButton = document.querySelector("#copyCodeButton");
const downloadCodeButton = document.querySelector("#downloadCodeButton");
const codeTitle = document.querySelector("#codeTitle");
const codeDescription = document.querySelector("#codeDescription");
const languageButtons = document.querySelectorAll(".language-button");
let activeView = "map";
let activeLanguage = "vbnet";

const LANGUAGE_CONFIG = {
  vbnet: {
    title: "VB.NET Boilerplate",
    description: "Each room box becomes one subroutine.",
    extension: "vb",
    comment: "'"
  },
  smallbasic: {
    title: "Small Basic Boilerplate",
    description: "Each room box becomes one Sub block.",
    extension: "sb",
    comment: "'"
  },
  python: {
    title: "Python Boilerplate",
    description: "Each room box becomes one function.",
    extension: "py",
    comment: "#"
  },
  java: {
    title: "Java Boilerplate",
    description: "Each room box becomes one static method.",
    extension: "java",
    comment: "//"
  },
  csharp: {
    title: "C# Boilerplate",
    description: "Each room box becomes one static method.",
    extension: "cs",
    comment: "//"
  }
};

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return structuredClone(defaultState);
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed.boxes) || !Array.isArray(parsed.links)) return structuredClone(defaultState);
    parsed.meta = normalizeMeta(parsed.meta);
    return parsed;
  } catch {
    return structuredClone(defaultState);
  }
}

function normalizeMeta(meta) {
  return {
    title: typeof meta?.title === "string" ? meta.title : "",
    projectName: typeof meta?.projectName === "string" ? meta.projectName : ""
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function render() {
  renderBoxes();
  renderLinks();
  renderPanel();
  renderMeta();
  renderCode();
  renderView();
  updateModeText();
  saveState();
}

function refreshSelection() {
  boxLayer.querySelectorAll(".box").forEach((node) => {
    const id = node.dataset.id;
    node.classList.toggle("selected", selectedBoxId === id && !selectedLinkId);
    node.classList.toggle("connect-source", connectDraft?.from === id);
  });
  renderLinks();
  renderPanel();
  renderMeta();
  renderCode();
  renderView();
  updateModeText();
  saveState();
}

function renderMeta() {
  state.meta = normalizeMeta(state.meta);
  mapTitleInput.value = state.meta.title;
  projectNameInput.value = state.meta.projectName;
  printTitle.textContent = state.meta.title.trim() || "Untitled Map";
  printProject.textContent = `Project: ${state.meta.projectName.trim() || "Not set"}`;
}

function renderView() {
  const showMap = activeView === "map";
  board.classList.toggle("active", showMap);
  codeView.classList.toggle("active", !showMap);
  mapViewButton.classList.toggle("active", showMap);
  codeViewButton.classList.toggle("active", !showMap);
}

function renderCode() {
  const config = LANGUAGE_CONFIG[activeLanguage];
  codeTitle.textContent = config.title;
  codeDescription.textContent = config.description;
  downloadCodeButton.textContent = `Download .${config.extension}`;
  languageButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.language === activeLanguage);
  });
  vbCodeOutput.textContent = generateCode();
}

function generateCode() {
  const generators = {
    vbnet: generateVbCode,
    smallbasic: generateSmallBasicCode,
    python: generatePythonCode,
    java: generateJavaCode,
    csharp: generateCSharpCode
  };
  return generators[activeLanguage]();
}

function roomNamesFor(language) {
  const usedNames = new Map();
  return state.boxes.map((box) => uniqueCodeName(box.name, usedNames, language));
}

function emptyCodeMessage(language) {
  const config = LANGUAGE_CONFIG[language];
  return `${config.comment} Add rooms to the map to generate ${config.title.toLowerCase()}.`;
}

function codeHeader(commentPrefix) {
  return [
    `${commentPrefix} Generated by Harrow Bangkok Direction Map Builder`,
    `${commentPrefix} Title: ${state.meta.title.trim() || "Untitled Map"}`,
    `${commentPrefix} Project: ${state.meta.projectName.trim() || "Not set"}`
  ];
}

function generateVbCode() {
  if (state.boxes.length === 0) {
    return emptyCodeMessage("vbnet");
  }

  const lines = [
    "Imports System",
    "",
    ...codeHeader("'"),
    "",
    "Module Program"
  ];

  const names = roomNamesFor("pascal");
  lines.push("    Sub Main()");
  lines.push("        ");
  lines.push("    End Sub");
  lines.push("");

  names.forEach((subName) => {
    lines.push(`    Sub ${subName}()`);
    lines.push("        ");
    lines.push("    End Sub");
    lines.push("");
  });

  lines.push("End Module");
  return lines.join("\n");
}

function generateSmallBasicCode() {
  if (state.boxes.length === 0) {
    return emptyCodeMessage("smallbasic");
  }

  const lines = [
    ...codeHeader("'"),
    "",
    "' Start your program here.",
    ""
  ];

  roomNamesFor("pascal").forEach((subName) => {
    lines.push(`Sub ${subName}`);
    lines.push("  ");
    lines.push("EndSub");
    lines.push("");
  });

  return lines.join("\n");
}

function generatePythonCode() {
  if (state.boxes.length === 0) {
    return emptyCodeMessage("python");
  }

  const lines = [
    ...codeHeader("#"),
    ""
  ];

  roomNamesFor("snake").forEach((functionName) => {
    lines.push(`def ${functionName}():`);
    lines.push("    ");
    lines.push("");
  });

  return lines.join("\n");
}

function generateJavaCode() {
  if (state.boxes.length === 0) {
    return emptyCodeMessage("java");
  }

  const lines = [
    ...codeHeader("//"),
    "",
    "public class DirectionMapRooms {",
    "    public static void main(String[] args) {",
    "        ",
    "    }",
    ""
  ];

  roomNamesFor("camel").forEach((methodName) => {
    lines.push(`    public static void ${methodName}() {`);
    lines.push("        ");
    lines.push("    }");
    lines.push("");
  });

  lines.push("}");
  return lines.join("\n");
}

function generateCSharpCode() {
  if (state.boxes.length === 0) {
    return emptyCodeMessage("csharp");
  }

  const lines = [
    "using System;",
    "",
    ...codeHeader("//"),
    "",
    "public class DirectionMapRooms",
    "{",
    "    public static void Main(string[] args)",
    "    {",
    "        ",
    "    }",
    ""
  ];

  roomNamesFor("pascal").forEach((methodName) => {
    lines.push(`    public static void ${methodName}()`);
    lines.push("    {");
    lines.push("        ");
    lines.push("    }");
    lines.push("");
  });

  lines.push("}");
  return lines.join("\n");
}

function uniqueCodeName(name, usedNames, style) {
  const base = toCodeIdentifier(name, style);
  const count = usedNames.get(base) ?? 0;
  usedNames.set(base, count + 1);
  return count === 0 ? base : `${base}_${count + 1}`;
}

function toCodeIdentifier(name, style = "pascal") {
  const parts = name
    .replace(/[^A-Za-z0-9_]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (style === "snake") {
    const snake = parts.join("_").toLowerCase() || "room";
    return /^[A-Za-z_]/.test(snake) ? snake : `room_${snake}`;
  }

  const pascal = parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("") || "Room";

  const identifier = /^[A-Za-z_]/.test(pascal) ? pascal : `Room${pascal}`;
  if (style === "camel") {
    return identifier.charAt(0).toLowerCase() + identifier.slice(1);
  }
  return identifier;
}

function renderBoxes() {
  boxLayer.innerHTML = "";
  state.boxes.forEach((box) => {
    const node = document.createElement("button");
    node.className = "box";
    node.type = "button";
    node.dataset.id = box.id;
    node.style.transform = `translate(${box.x}px, ${box.y}px)`;
    node.classList.toggle("selected", selectedBoxId === box.id && !selectedLinkId);
    node.classList.toggle("connect-source", connectDraft?.from === box.id);
    node.setAttribute("aria-label", `${box.name.replace(/\n/g, " ")} box`);

    const name = document.createElement("span");
    name.className = "box-name";
    name.textContent = box.name;
    node.append(name);

    DIRECTIONS.forEach((direction) => {
      const handle = document.createElement("span");
      handle.className = "handle";
      handle.dataset.direction = direction;
      handle.title = `Start ${direction} link`;
      handle.textContent = direction;
      node.append(handle);
    });

    boxLayer.append(node);
  });
}

function renderLinks() {
  linkLayer.innerHTML = "";

  state.links.forEach((link) => {
    const from = getBox(link.from);
    const to = getBox(link.to);
    if (!from || !to) return;

    const path = linkPath(from, to, link);
    const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    group.dataset.id = link.id;

    const hit = document.createElementNS("http://www.w3.org/2000/svg", "path");
    hit.setAttribute("d", path.d);
    hit.setAttribute("class", "link-hit");
    hit.dataset.id = link.id;

    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    line.setAttribute("d", path.d);
    line.setAttribute("class", `link-line${selectedLinkId === link.id ? " selected" : ""}`);

    const sourceLabel = document.createElementNS("http://www.w3.org/2000/svg", "text");
    sourceLabel.setAttribute("x", path.sourceLabel.x);
    sourceLabel.setAttribute("y", path.sourceLabel.y);
    sourceLabel.setAttribute("class", "link-label");
    sourceLabel.setAttribute("text-anchor", "middle");
    sourceLabel.setAttribute("dominant-baseline", "middle");
    sourceLabel.textContent = link.direction;

    const targetLabel = document.createElementNS("http://www.w3.org/2000/svg", "text");
    targetLabel.setAttribute("x", path.targetLabel.x);
    targetLabel.setAttribute("y", path.targetLabel.y);
    targetLabel.setAttribute("class", "link-label");
    targetLabel.setAttribute("text-anchor", "middle");
    targetLabel.setAttribute("dominant-baseline", "middle");
    targetLabel.textContent = OPPOSITE[link.direction] ?? "";

    const control = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    control.setAttribute("cx", path.control.x);
    control.setAttribute("cy", path.control.y);
    control.setAttribute("r", "8");
    control.setAttribute("class", `link-control${selectedLinkId === link.id ? " selected" : ""}`);
    control.dataset.id = link.id;

    group.append(hit, line, sourceLabel, targetLabel, control);
    linkLayer.append(group);
  });
}

function renderPanel() {
  const selectedBox = getBox(selectedBoxId);
  const selectedLink = getLink(selectedLinkId);

  boxNameInput.disabled = !selectedBox;
  renameBoxButton.disabled = !selectedBox;
  deleteBoxButton.disabled = !selectedBox;
  boxNameInput.value = selectedBox?.name ?? "";

  fillBoxSelect(linkFromSelect, selectedLink?.from);
  fillBoxSelect(linkToSelect, selectedLink?.to);
  linkDirectionSelect.value = selectedLink?.direction ?? "N";

  const linkDisabled = !selectedLink;
  linkFromSelect.disabled = linkDisabled;
  linkDirectionSelect.disabled = linkDisabled;
  linkToSelect.disabled = linkDisabled;
  applyLinkButton.disabled = linkDisabled;
  deleteLinkButton.disabled = linkDisabled;
}

function fillBoxSelect(select, selectedId) {
  select.innerHTML = "";
  state.boxes.forEach((box) => {
    const option = document.createElement("option");
    option.value = box.id;
    option.textContent = box.name.replace(/\n/g, " ");
    option.selected = box.id === selectedId;
    select.append(option);
  });
}

function updateModeText() {
  connectModeButton.classList.toggle("active", connectMode);
  connectModeButton.setAttribute("aria-pressed", String(connectMode));
  if (connectDraft) {
    modeLabel.textContent = `Linking ${connectDraft.direction}`;
    statusText.textContent = "Select the destination box to finish the connection.";
    return;
  }
  if (connectMode) {
    modeLabel.textContent = "Link mode";
    statusText.textContent = "Select a source box, then choose N, NE, E, SE, S, SW, W, or NW.";
    return;
  }
  if (selectedLinkId) {
    modeLabel.textContent = "Link selected";
    statusText.textContent = "Change its direction or endpoints in the panel.";
    return;
  }
  modeLabel.textContent = "Select and move boxes";
  statusText.textContent = "Drag boxes around the board. Links stay attached.";
}

function getBox(id) {
  return state.boxes.find((box) => box.id === id);
}

function getLink(id) {
  return state.links.find((link) => link.id === id);
}

function boxCenter(box) {
  return { x: box.x + 76, y: box.y + 43 };
}

function anchorFor(box, direction) {
  const cx = box.x + 76;
  const cy = box.y + 43;
  const left = box.x;
  const right = box.x + 152;
  const top = box.y;
  const bottom = box.y + 86;
  const anchors = {
    N: { x: cx, y: top },
    NE: { x: right, y: top },
    E: { x: right, y: cy },
    SE: { x: right, y: bottom },
    S: { x: cx, y: bottom },
    SW: { x: left, y: bottom },
    W: { x: left, y: cy },
    NW: { x: left, y: top }
  };
  return anchors[direction] ?? anchors.E;
}

function linkPath(from, to, link) {
  const direction = link.direction;
  const start = anchorFor(from, direction);
  const end = anchorFor(to, OPPOSITE[direction] ?? "W");
  const fromCenter = boxCenter(from);
  const toCenter = boxCenter(to);
  const distance = Math.max(70, Math.min(180, Math.hypot(toCenter.x - fromCenter.x, toCenter.y - fromCenter.y) * 0.32));
  const vector = directionVector(direction);
  const reverse = { x: -vector.x, y: -vector.y };
  const c1 = { x: start.x + vector.x * distance, y: start.y + vector.y * distance };
  const c2 = { x: end.x + reverse.x * distance, y: end.y + reverse.y * distance };
  const control = link.control ?? { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  return {
    d: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${control.x} ${control.y}, ${control.x} ${control.y} S ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
    control,
    sourceLabel: { x: start.x + vector.x * 32, y: start.y + vector.y * 32 },
    targetLabel: { x: end.x + reverse.x * 32, y: end.y + reverse.y * 32 }
  };
}

function directionVector(direction) {
  const vectors = {
    N: { x: 0, y: -1 },
    NE: { x: 0.72, y: -0.72 },
    E: { x: 1, y: 0 },
    SE: { x: 0.72, y: 0.72 },
    S: { x: 0, y: 1 },
    SW: { x: -0.72, y: 0.72 },
    W: { x: -1, y: 0 },
    NW: { x: -0.72, y: -0.72 }
  };
  return vectors[direction] ?? vectors.E;
}

function uniqueId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function selectBox(id) {
  selectedBoxId = id;
  selectedLinkId = null;
  render();
}

function selectLink(id) {
  selectedLinkId = id;
  selectedBoxId = null;
  connectDraft = null;
  connectMode = false;
  render();
}

function addBox() {
  const count = state.boxes.length + 1;
  const box = {
    id: uniqueId("box"),
    name: `Room ${count}`,
    x: 140 + (count % 5) * 42,
    y: 130 + (count % 4) * 38
  };
  state.boxes.push(box);
  selectedBoxId = box.id;
  selectedLinkId = null;
  render();
  showToast("Box added.");
}

function deleteSelectedBox() {
  if (!selectedBoxId) return;
  const index = state.boxes.findIndex((box) => box.id === selectedBoxId);
  if (index === -1) return;
  state.links = state.links.filter((link) => link.from !== selectedBoxId && link.to !== selectedBoxId);
  state.boxes.splice(index, 1);
  selectedBoxId = state.boxes[0]?.id ?? null;
  selectedLinkId = null;
  render();
  showToast("Box and attached links deleted.");
}

function renameSelectedBox() {
  const box = getBox(selectedBoxId);
  if (!box) return;
  const next = boxNameInput.value.trim();
  if (!next) {
    showToast("Box name cannot be blank.");
    return;
  }
  box.name = next;
  render();
}

function createOrReplaceLink(from, to, direction) {
  if (from === to) {
    showToast("Choose two different boxes.");
    return;
  }
  const existing = state.links.find((link) => link.from === from && link.to === to && link.direction === direction);
  if (existing) {
    selectedLinkId = existing.id;
    showToast("That directional link already exists.");
  } else {
    const link = { id: uniqueId("link"), from, to, direction };
    state.links.push(link);
    selectedLinkId = link.id;
    showToast("Link connected.");
  }
  selectedBoxId = null;
  connectDraft = null;
  connectMode = false;
  render();
}

function applySelectedLink() {
  const link = getLink(selectedLinkId);
  if (!link) return;
  if (linkFromSelect.value === linkToSelect.value) {
    showToast("A link needs two different boxes.");
    return;
  }
  const duplicate = state.links.find((candidate) =>
    candidate.id !== link.id &&
    candidate.from === linkFromSelect.value &&
    candidate.to === linkToSelect.value &&
    candidate.direction === linkDirectionSelect.value
  );
  if (duplicate) {
    showToast("That directional link already exists.");
    return;
  }
  link.from = linkFromSelect.value;
  link.to = linkToSelect.value;
  link.direction = linkDirectionSelect.value;
  render();
}

function deleteSelectedLink() {
  if (!selectedLinkId) return;
  state.links = state.links.filter((link) => link.id !== selectedLinkId);
  selectedLinkId = null;
  render();
  showToast("Link deleted.");
}

function showToast(message) {
  clearTimeout(toastTimer);
  document.querySelector(".toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  board.append(toast);
  toastTimer = setTimeout(() => toast.remove(), 2100);
}

function boardPoint(event) {
  const rect = board.getBoundingClientRect();
  return {
    x: event.clientX - rect.left + board.scrollLeft,
    y: event.clientY - rect.top + board.scrollTop
  };
}

boxLayer.addEventListener("pointerdown", (event) => {
  const handle = event.target.closest(".handle");
  const boxNode = event.target.closest(".box");
  if (!boxNode) return;

  const id = boxNode.dataset.id;
  if (handle) {
    event.stopPropagation();
    connectDraft = { from: id, direction: handle.dataset.direction };
    selectedBoxId = id;
    selectedLinkId = null;
    connectMode = true;
    render();
    return;
  }

  if (connectDraft && connectDraft.from !== id) {
    createOrReplaceLink(connectDraft.from, id, connectDraft.direction);
    return;
  }

  selectedBoxId = id;
  selectedLinkId = null;
  connectDraft = null;
  refreshSelection();
  const box = getBox(id);
  const point = boardPoint(event);
  drag = {
    id,
    offsetX: point.x - box.x,
    offsetY: point.y - box.y,
    pointerId: event.pointerId
  };
  try {
    boxNode.setPointerCapture(event.pointerId);
  } catch {
    // Some embedded browsers reject capture for synthetic drag events.
  }
});

document.addEventListener("pointermove", (event) => {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const box = getBox(drag.id);
  if (!box) return;
  event.preventDefault();
  const point = boardPoint(event);
  box.x = Math.max(26, Math.min(1420, point.x - drag.offsetX));
  box.y = Math.max(26, Math.min(880, point.y - drag.offsetY));
  const boxNode = boxLayer.querySelector(`.box[data-id="${CSS.escape(box.id)}"]`);
  if (boxNode) {
    boxNode.classList.add("dragging");
    boxNode.style.transform = `translate(${box.x}px, ${box.y}px)`;
  }
  renderLinks();
  saveState();
});

document.addEventListener("pointermove", (event) => {
  if (!linkDrag || linkDrag.pointerId !== event.pointerId) return;
  const link = getLink(linkDrag.id);
  if (!link) return;
  event.preventDefault();
  const point = boardPoint(event);
  link.control = {
    x: Math.max(26, Math.min(1540, point.x - linkDrag.offsetX)),
    y: Math.max(26, Math.min(940, point.y - linkDrag.offsetY))
  };
  renderLinks();
  saveState();
});

document.addEventListener("pointerup", (event) => {
  if (drag?.pointerId === event.pointerId) {
    boxLayer.querySelector(`.box[data-id="${CSS.escape(drag.id)}"]`)?.classList.remove("dragging");
    drag = null;
  }
  if (linkDrag?.pointerId === event.pointerId) {
    linkLayer.querySelector(`.link-control[data-id="${CSS.escape(linkDrag.id)}"]`)?.classList.remove("dragging");
    linkDrag = null;
  }
});

document.addEventListener("pointercancel", (event) => {
  if (drag?.pointerId === event.pointerId) {
    boxLayer.querySelector(`.box[data-id="${CSS.escape(drag.id)}"]`)?.classList.remove("dragging");
    drag = null;
  }
  if (linkDrag?.pointerId === event.pointerId) {
    linkLayer.querySelector(`.link-control[data-id="${CSS.escape(linkDrag.id)}"]`)?.classList.remove("dragging");
    linkDrag = null;
  }
});

linkLayer.addEventListener("click", (event) => {
  const hit = event.target.closest(".link-hit");
  if (!hit) return;
  selectLink(hit.dataset.id);
});

linkLayer.addEventListener("pointerdown", (event) => {
  const control = event.target.closest(".link-control");
  if (!control) return;
  event.stopPropagation();
  selectedLinkId = control.dataset.id;
  selectedBoxId = null;
  connectDraft = null;
  connectMode = false;
  const link = getLink(selectedLinkId);
  if (!link) return;
  const point = boardPoint(event);
  link.control ??= { x: point.x, y: point.y };
  linkDrag = {
    id: link.id,
    pointerId: event.pointerId,
    offsetX: point.x - link.control.x,
    offsetY: point.y - link.control.y
  };
  control.classList.add("dragging");
  try {
    control.setPointerCapture(event.pointerId);
  } catch {
    // Some embedded browsers reject capture for synthetic drag events.
  }
  refreshSelection();
});

board.addEventListener("pointerdown", (event) => {
  if (event.target !== board) return;
  selectedBoxId = null;
  selectedLinkId = null;
  connectDraft = null;
  render();
});

addBoxButton.addEventListener("click", addBox);
connectModeButton.addEventListener("click", () => {
  connectMode = !connectMode;
  connectDraft = null;
  selectedLinkId = null;
  render();
});

resetButton.addEventListener("click", () => {
  const next = structuredClone(defaultState);
  state.meta = next.meta;
  state.boxes = next.boxes;
  state.links = next.links;
  selectedBoxId = null;
  selectedLinkId = null;
  connectDraft = null;
  connectMode = false;
  render();
  showToast("Board cleared.");
});

mapTitleInput.addEventListener("input", () => {
  state.meta.title = mapTitleInput.value;
  renderMeta();
  renderCode();
  saveState();
});

projectNameInput.addEventListener("input", () => {
  state.meta.projectName = projectNameInput.value;
  renderMeta();
  renderCode();
  saveState();
});

renameBoxButton.addEventListener("click", renameSelectedBox);
boxNameInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") renameSelectedBox();
});
deleteBoxButton.addEventListener("click", deleteSelectedBox);
applyLinkButton.addEventListener("click", applySelectedLink);
deleteLinkButton.addEventListener("click", deleteSelectedLink);

exportButton.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "direction-map.json";
  link.click();
  URL.revokeObjectURL(url);
});

printButton.addEventListener("click", () => {
  window.print();
});

mapViewButton.addEventListener("click", () => {
  activeView = "map";
  renderView();
});

codeViewButton.addEventListener("click", () => {
  activeView = "code";
  renderCode();
  renderView();
});

copyCodeButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(generateCode());
    showToast(`${LANGUAGE_CONFIG[activeLanguage].title} copied.`);
  } catch {
    showToast("Copy was blocked by the browser.");
  }
});

downloadCodeButton.addEventListener("click", () => {
  const config = LANGUAGE_CONFIG[activeLanguage];
  const blob = new Blob([generateCode()], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const fileBase = toCodeIdentifier(state.meta.projectName || "DirectionMapRooms", activeLanguage === "python" ? "snake" : "pascal");
  link.href = url;
  link.download = `${fileBase}.${config.extension}`;
  link.click();
  URL.revokeObjectURL(url);
});

languageButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeLanguage = button.dataset.language;
    renderCode();
  });
});

importButton.addEventListener("click", () => importFileInput.click());
importFileInput.addEventListener("change", async () => {
  const file = importFileInput.files[0];
  if (!file) return;
  try {
    const imported = JSON.parse(await file.text());
    if (!Array.isArray(imported.boxes) || !Array.isArray(imported.links)) throw new Error("Invalid map");
    state.meta = normalizeMeta(imported.meta);
    state.boxes = imported.boxes;
    state.links = imported.links;
    selectedBoxId = state.boxes[0]?.id ?? null;
    selectedLinkId = null;
    connectDraft = null;
    render();
    showToast("Map imported.");
  } catch {
    showToast("That file is not a valid map export.");
  } finally {
    importFileInput.value = "";
  }
});

window.addEventListener("keydown", (event) => {
  if (event.target.matches("input, select")) return;
  if (event.key === "Delete" || event.key === "Backspace") {
    if (selectedLinkId) deleteSelectedLink();
    else if (selectedBoxId) deleteSelectedBox();
  }
  if (event.key === "Escape") {
    connectDraft = null;
    connectMode = false;
    render();
  }
});

render();
