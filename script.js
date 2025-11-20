// Logic Circuit Simulator (Konva)
// Expression printing included. Zoom limited to inside canvas.

// Konva Stage 
const stage = new Konva.Stage({
  container: "circuitCanvas",
  width: 900,
  height: 500,
  draggable: true,
});
const layer = new Konva.Layer();
stage.add(layer);

// Zoom Limit Controls (Zoom only inside canvas) 
const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.0;

stage.on("wheel", (e) => {
  const rect = document.getElementById("circuitCanvas").getBoundingClientRect();
  const mouseX = e.evt.clientX;
  const mouseY = e.evt.clientY;

  // Only zoom if mouse is inside the Konva DIV
  if (mouseX < rect.left || mouseX > rect.right ||mouseY < rect.top ||mouseY > rect.bottom
  ) {
    return; 
  }

  e.evt.preventDefault();

  const scaleBy = 1.1;
  const oldScale = stage.scaleX();
  const pointer = stage.getPointerPosition();

  let direction = e.evt.deltaY < 0 ? 1 : -1;
  let newScale = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy;

  newScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale));

  const mousePointTo = {
    x: (pointer.x - stage.x()) / oldScale,
    y: (pointer.y - stage.y()) / oldScale,
  };

  stage.scale({ x: newScale, y: newScale });
  stage.position({
    x: pointer.x - mousePointTo.x * newScale,
    y: pointer.y - mousePointTo.y * newScale,
  });

  stage.batchDraw();
});

// Gate Geometry 
const OR_OUTPUT_X = 75;
const AND_OUTPUT_X = 60;
const NOT_OUTPUT_X = 55;

const BASE_SHAPE_HEIGHT = 50;
const NOT_BASE_HEIGHT = 30;

const GATE_SHAPES = {
  AND: (ctx) => {
    ctx.moveTo(0, 0);
    ctx.lineTo(40, 0);
    ctx.quadraticCurveTo(80, 25, 40, 50);
    ctx.lineTo(0, 50);
    ctx.closePath();
  },
OR: (ctx) => {
    ctx.moveTo(0, 0);
    // This first curve is the back of the gate
    ctx.quadraticCurveTo(17, 25, 0, 50);
    // These two bezier curves create the sharp point at the front
    ctx.bezierCurveTo(23, 50, 57, 42, 75, 25);
    ctx.bezierCurveTo(57, 8, 23, 0, 0, 0);
    ctx.closePath();
},
  NOT: (ctx) => {
    ctx.moveTo(0, 0);
    ctx.lineTo(40, 15);
    ctx.lineTo(0, 30);
    ctx.closePath();
  },
};

// Classes 
class LogicGate {
  constructor(type, x, y, inputs = [], label = null) {
    this.type = type;
    this.inputs = inputs;
    this.label = label || type;

    this.height =
      type === "NOT"
        ? NOT_BASE_HEIGHT
        : Math.max(BASE_SHAPE_HEIGHT, inputs.length * 30);

    this.width = 80;
    this.group = new Konva.Group({ x, y });

    const body = new Konva.Shape({
      stroke: "#222",
      strokeWidth: 2,
      fill: type === "AND" ? "#4CAF50" : type === "OR" ? "#1976D2" : "#FF9800",
      sceneFunc: (ctx, shape) => {
        ctx.save();
        ctx.scale(
          1,
          this.height / (type === "NOT" ? NOT_BASE_HEIGHT : BASE_SHAPE_HEIGHT)
        );
        ctx.beginPath();
        GATE_SHAPES[type](ctx);
        ctx.restore();
        ctx.fillStrokeShape(shape);
      },
    });

    this.group.add(body);

    this.group.add(
      new Konva.Text({
        x: 0,
        y: -18,
        text: this.label,
        fontSize: 13,
        fill: "#000",
      })
    );

    if (type === "NOT") {
      this.group.add(
        new Konva.Circle({
          x: 48,
          y: 15,
          radius: 4,
          fill: "white",
          stroke: "black",
        })
      );
    }

    layer.add(this.group);
  }

  getOutputPoint() {
    const gx = this.group.x();
    const gy = this.group.y();

    if (this.type === "NOT")
      return { x: gx + NOT_OUTPUT_X, y: gy + this.height / 2 };

    if (this.type === "OR")
      return { x: gx + OR_OUTPUT_X, y: gy + this.height / 2 };

    if (this.type === "AND")
      return { x: gx + AND_OUTPUT_X, y: gy + this.height / 2 };

    return { x: gx + this.width, y: gy + this.height / 2 };
  }

  getInputPoints() {
    if (this.type === "NOT")
      return [{ x: this.group.x(), y: this.group.y() + this.height / 2 }];


    if (this.type === 'OR') {
        const pts = [];
        const step = this.height / (this.inputs.length + 1);
        for (let i = 0; i < this.inputs.length; i++) {
            const yPos = this.group.y() + step * (i + 1);
            
            const relativeY = (yPos - this.group.y()) / this.height * BASE_SHAPE_HEIGHT;
            const t = (relativeY - 25) / 25;
            const xOffset = 17 * (1 - t * t); 
            pts.push({ x: this.group.x() + xOffset - 10, y: yPos });
        }
        return pts;
    }

    const pts = [];
    const step = this.height / (this.inputs.length + 1);
    for (let i = 0; i < this.inputs.length; i++) {
      pts.push({
        x: this.group.x(),
        y: this.group.y() + step * (i + 1),
      });
    }
    return pts;
  }

  eval(values) {
    if (this.type === "NOT") return 1 - values[0];
    if (this.type === "AND") return values.reduce((a, b) => a & b, 1);
    if (this.type === "OR") return values.reduce((a, b) => a | b, 0);
    return 0;
  }
}

class InputNode {
  constructor(label, x, y) {
    this.label = label;
    this.value = 0; // Default value

    this.group = new Konva.Group({ x, y });

    this.group.add(
      new Konva.Text({
        x: -30,
        y: -10,
        text: label,
        fontSize: 18,
        fill: "#0A66C2",
      })
    );

    this.group.add(
      new Konva.Circle({
        x: 20,
        y: 0,
        radius: 6,
        fill: "#0A66C2",
        stroke: "black",
      })
    );

    layer.add(this.group);
  }

  getOutputPoint() {
    return {
      x: this.group.x() + 20,
      y: this.group.y(),
    };
  }

  eval(row) {
    return row[this.label];
  }
}

// Circuit Manager 
class Circuit {
  constructor() {
    this.elements = [];
    this.wires = [];
    this.top = null;
    this.inputNodes = {};
  }

  add(e) {
    this.elements.push(e);
  }

  clear() {
    this.elements = [];
    this.wires = [];
    this.top = null;
    this.inputNodes = {};
    layer.destroyChildren();
    document.getElementById("toggleContainer").innerHTML = "";
    layer.draw();
  }

  drawWire(a, b) {
    const mid = (a.x + b.x) / 2;

    // The line should stop just before the arrowhead begins.
    // Konva's arrow places the tip at the last point, so we don't need to overshoot.

    const ln = new Konva.Arrow({
      points: [a.x, a.y, mid, a.y, mid, b.y, b.x, b.y],
      stroke: "#333",
      strokeWidth: 2,
      pointerLength: 8,
      pointerWidth: 8,
    });
    layer.add(ln);
    this.wires.push(ln);
  }

  draw() {
    this.wires.forEach((w) => w.destroy());
    this.wires = [];

    this.elements.forEach((el) => {
      if (!el.inputs) return;
      const inputs = el.getInputPoints();
      el.inputs.forEach((src, i) =>
        this.drawWire(src.getOutputPoint(), inputs[i])
      );
    });

    if (this.top) {
      const out = this.top.getOutputPoint();
      const end = { x: out.x + 30, y: out.y };

      const wire = new Konva.Arrow({
        points: [out.x, out.y, end.x, end.y],
        stroke: "red",
        strokeWidth: 3,
        pointerLength: 10,
        pointerWidth: 10,
      });

      const dot = new Konva.Circle({
        x: end.x + 10,
        y: end.y,
        radius: 6,
        fill: "red",
        stroke: "black",
      });

      const txt = new Konva.Text({
        x: end.x + 20,
        y: end.y - 10,
        text: `Output = ?`,
        fontSize: 14,
        fill: "red",
      });

      layer.add(wire, dot, txt);
      this.wires.push(wire);
    }
    this.updateLiveState();

    layer.draw();
  }

  updateLiveState() {
    if (!this.top) return;

    const currentValues = {};
    Object.keys(this.inputNodes).forEach(label => {
        currentValues[label] = this.inputNodes[label].value || 0;
    });

    const finalOutput = evalNode(this.top, currentValues);

    // Update wire colors
    this.wires.forEach(wire => {
        // Find which element is the source of this wire
        const sourceElement = this.elements.find(el => {
            const p = el.getOutputPoint();
            return Math.abs(wire.points()[0] - p.x) < 1 && Math.abs(wire.points()[1] - p.y) < 1;
        });

        if (sourceElement) {
            const sourceValue = evalNode(sourceElement, currentValues);
            // Set wire color: green for 1, red for 0
            if (wire.stroke() !== (sourceValue ? '#00D100' : '#FF4136')) {
                wire.stroke(sourceValue ? '#00D100' : '#FF4136');
            }
        }
    });

    // Update final output text
    const outputText = layer.find(node => node instanceof Konva.Text && node.text().startsWith('Output'));
    if (outputText.length > 0) {
        const color = finalOutput ? '#00D100' : '#FF4136';
        const textNode = outputText[0];
        
        textNode.text(`Output = ${finalOutput}`);
        textNode.fill(color);

        // Find the associated final wire and dot to color them too.
        // The final wire is the last one added that has only 2 points (a straight line).
        const finalWire = this.wires.find(w => w.points().length === 4 && w.points()[0] === this.top.getOutputPoint().x);
        if (finalWire) {
            finalWire.stroke(color);
            const finalDot = layer.find(node => node instanceof Konva.Circle && node.x() === finalWire.points()[2] + 10);
            if (finalDot.length > 0) {
                finalDot[0].fill(color);
            }
        }
    }

    layer.batchDraw();
  }
}
const circuit = new Circuit();

// Tokenization 
const SYM = { "∧": "AND", "∨": "OR", "¬": "NOT", "→": "IMP" };

function syntaxError(msg) {
  throw new Error("SYNTAX ERROR: " + msg);
}

function tokenize(expr) {
  if (!expr.trim()) syntaxError("Expression is empty.");

  if (/[^A-Za-z0-9∧∨¬→() \t]/.test(expr))
    syntaxError("Invalid characters in expression.");

  let raw = expr
    .toUpperCase()
    .replace(/([\(\)∧∨¬→])/g, " $1 ")
    .split(/\s+/)
    .filter(Boolean);

  for (let i = 0; i < raw.length; i++) {
    const cur = raw[i];
    const nxt = raw[i + 1];

    if ("∧∨→".includes(cur) && "∧∨→".includes(nxt))
      syntaxError(`Consecutive binary operators "${cur}${nxt}"`);

    if (/^[A-Z][A-Z0-9]*$/.test(cur) && /^[A-Z][A-Z0-9]*$/.test(nxt))
      syntaxError(`Missing operator between "${cur}" and "${nxt}"`);

    if (/^[A-Z][A-Z0-9]*$/.test(cur) && nxt === "(")
      syntaxError(`Missing operator before '(' after "${cur}"`);

    if (/^[A-Z][A-Z0-9]*$/.test(cur) && nxt === "¬")
      syntaxError(`Missing operator before NOT after "${cur}"`);

    if (cur === "(" && nxt === ")")
      syntaxError("Empty parentheses are not allowed.");
  }

  let joined = raw.join(" ");
  while (joined.includes("¬ ¬")) joined = joined.replace("¬ ¬", "");
  raw = joined.split(/\s+/).filter(Boolean);

  return raw.map((t) => SYM[t] || t);
}

// Infix to RPN 
function toRPN(tokens) {
  const prec = {
    NOT: 3,
    AND: 2,
    OR: 1,
    IMP: 1,
  };

  const out = [];
  const ops = [];

  let expectOperand = true;

  for (const t of tokens) {
    if (/^[A-Z][A-Z0-9]*$/.test(t) && !(t in prec) && t !== "NOT") {
      if (!expectOperand) syntaxError(`Missing operator before "${t}".`);
      out.push(t);
      expectOperand = false;
      continue;
    }

    if (t === "NOT") {
      ops.push(t);
      expectOperand = true;
      continue;
    }

    if (t === "(") {
      ops.push(t);
      expectOperand = true;
      continue;
    }

    if (t === ")") {
      while (ops.length && ops.at(-1) !== "(") out.push(ops.pop());
      if (!ops.length) syntaxError("Extra ')'");
      ops.pop();
      expectOperand = false;
      continue;
    }

    if (t in prec) {
      if (expectOperand) syntaxError(`Missing left operand before "${t}".`);

      while (ops.length && ops.at(-1) !== "(" && prec[ops.at(-1)] >= prec[t])
        out.push(ops.pop());

      ops.push(t);
      expectOperand = true;
      continue;
    }

    syntaxError("Invalid token: " + t);
  }

  if (expectOperand) syntaxError("Expression ends unexpectedly.");

  while (ops.length) {
    const op = ops.pop();
    if (op === "(") syntaxError("Missing ')'");
    out.push(op);
  }

  return out;
}

// RPN Builder 
function buildCircuitFromRPN(rpn) {
  const stack = [];
  let y = 60;

  const avgY = (a, b) => (a.getOutputPoint().y + b.getOutputPoint().y) / 2;

  const pop2 = () => {
    if (stack.length < 2) syntaxError("Missing operand.");
    const b = stack.pop();
    const a = stack.pop();
    return [a, b];
  };

  for (const tok of rpn) {
    if (tok === "AND") {
      const [a, b] = pop2();
      const newX = Math.max(a.getOutputPoint().x, b.getOutputPoint().x) + 80;

      const g = new LogicGate(
        "AND",
        newX,
        avgY(a, b) - 25,
        [a, b],
        `(${a.label} ∧ ${b.label})`
      );

      circuit.add(g);
      stack.push(g);
    } else if (tok === "OR") {
      const [a, b] = pop2();
      const newX = Math.max(a.getOutputPoint().x, b.getOutputPoint().x) + 80;

      const g = new LogicGate(
        "OR",
        newX,
        avgY(a, b) - 25,
        [a, b],
        `(${a.label} ∨ ${b.label})`
      );

      circuit.add(g);
      stack.push(g);
    } else if (tok === "NOT") {
      if (stack.length < 1) syntaxError("NOT missing operand.");

      const a = stack.pop();
      const p = a.getOutputPoint();

      const g = new LogicGate("NOT", p.x + 40, p.y - 15, [a], `¬${a.label}`);

      circuit.add(g);
      stack.push(g);
    } else if (tok === "IMP") {
      const [a, b] = pop2();

      const na = new LogicGate(
        "NOT",
        a.getOutputPoint().x + 40,
        a.getOutputPoint().y - 15,
        [a],
        `¬${a.label}`
      );

      circuit.add(na);

      const newX = Math.max(na.getOutputPoint().x, b.getOutputPoint().x) + 80;
      const g = new LogicGate(
        "OR",
        newX,
        avgY(na, b) - 25,
        [na, b],
        `${a.label} → ${b.label}`
      );

      circuit.add(g);
      stack.push(g);
    } else {
      const node = new InputNode(tok, 60, y);
      circuit.add(node);
      circuit.inputNodes[tok] = node;
      stack.push(node);
      y += 80;
    }
  }

  if (stack.length !== 1) syntaxError("Invalid expression.");

  circuit.top = stack[0];
  return stack[0];
}

// Truth Table 
function evalNode(node, row) {
  if (node instanceof InputNode) return row[node.label];
  const vals = node.inputs.map((n) => evalNode(n, row));
  return node.eval(vals);
}

function generateTruthTable() {
  const inputs = circuit.elements.filter((e) => e instanceof InputNode);
  const gates = circuit.elements.filter((e) => e instanceof LogicGate);

  const inputNames = inputs.map((i) => i.label).sort();
  const gateNames = gates.map((g) => g.label);

  const cols = [...inputNames, ...gateNames, "Output"];
  const rows = [];

  if (!circuit.top) {
    return { cols: [], rows: [] };
  }

  const n = inputNames.length;

  for (let i = 0; i < 1 << n; i++) {
    const row = {};

    inputNames.forEach((name, j) => {
      row[name] = (i >> (n - 1 - j)) & 1;
    });

    gates.forEach((g) => {
      row[g.label] = g.eval(g.inputs.map((n) => evalNode(n, row)));
    });

    row["Output"] = evalNode(circuit.top, row);
    rows.push(row);
  }

  return { cols, rows };
}

function renderTruthTable() {
  const { cols, rows } = generateTruthTable();

  if (!cols.length) {
    document.getElementById("truthTableContainer").innerHTML = "";
    return;
  }

  let html = "<table class='printable'><tr>";
  const escape = (str) => str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  cols.forEach((c) => (html += `<th>${escape(c)}</th>`));
  html += "</tr>";

  rows.forEach((r) => {
    html += "<tr>";
    cols.forEach((c) => (html += `<td>${r[c]}</td>`));
    html += "</tr>";
  });

  html += "</table>";
  document.getElementById("truthTableContainer").innerHTML = html;
}

// Print Function
document.getElementById("printBtn").onclick = () => {
  const expr = document.getElementById("expr").value;
  const tableHTML = document.getElementById("truthTableContainer").innerHTML;

  const dataURL = stage.toDataURL({ pixelRatio: 2 });

  let w = window.open("", "_blank");
  w.document.writeln(`
        <html>
            <head>
                <title>Print Logic Circuit</title>
                <style>
                    body { font-family: Arial; padding: 20px; }
                    h2 { text-align: center; }
                    img { display: block; margin: 20px auto; max-width: 100%; }
                    table { border-collapse: collapse; width: 700px; margin: 20px auto; }
                    th, td { border: 1px solid #333; padding: 6px; text-align: center; }
                </style>
            </head>
            <body>
                <h2>Expression:</h2>
                <h3 style="text-align:center;">${expr}</h3>
                <h2>Logic Circuit:</h2>
                <img src="${dataURL}"/>
                <h2>Truth Table:</h2>
                ${tableHTML}
                <script>window.onload = () => window.print();</script>
            </body>
        </html>
    `);
  w.document.close();
};

// Live Toggle System
function createToggleButtons() {
    const container = document.getElementById("toggleContainer");
    container.innerHTML = "";

    Object.keys(circuit.inputNodes).sort().forEach(label => {
        const node = circuit.inputNodes[label];
        node.value = 0;

        const button = document.createElement("button");
        button.className = "toggle-btn toggle-off";
        button.textContent = `${label} = 0`;

        const toggle = () => {
            node.value = 1 - node.value;
            button.textContent = `${label} = ${node.value}`;
            button.className = node.value ? "toggle-btn toggle-on" : "toggle-btn toggle-off";
            circuit.updateLiveState();
        };

        button.onclick = toggle;
        node.group.on('click tap', toggle);

        container.appendChild(button);
    });
}

// Draw Function
function drawFromExpression(expr) {
  try {
    circuit.clear();
    layer.draw();

    if (!expr.trim()) return;

    const tokens = tokenize(expr);
    const rpn = toRPN(tokens);

    buildCircuitFromRPN(rpn);
    circuit.draw();

    createToggleButtons();
    renderTruthTable();
  } catch (err) {
    alert(err.message || err);
    console.error(err);
  }
}

// UI Event Handlers
document.getElementById("drawBtn").onclick = () =>
  drawFromExpression(document.getElementById("expr").value);

document.getElementById("clearBtn").onclick = () => {
  circuit.clear();
  document.getElementById("expr").value = "";
  document.getElementById("truthTableContainer").innerHTML = "";
};

document.querySelectorAll(".opBtn").forEach((b) => {
  b.onclick = () => {
    const exprInput = document.getElementById("expr");
    const charToInsert = b.dataset.value;

    const cursorPos = exprInput.selectionStart;
    const currentValue = exprInput.value;

    const newValue = 
      currentValue.substring(0, cursorPos) + 
      charToInsert + 
      currentValue.substring(cursorPos);

    exprInput.value = newValue;
    exprInput.focus();
    exprInput.setSelectionRange(cursorPos + charToInsert.length, cursorPos + charToInsert.length);
  };
});