const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = __dirname;
const port = 5174;
const dataDir = path.join(root, "data");
const usersFile = path.join(dataDir, "users.json");

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function ensureDataFile() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(usersFile)) fs.writeFileSync(usersFile, "[]", "utf8");
}

function readUsers() {
  ensureDataFile();
  return JSON.parse(fs.readFileSync(usersFile, "utf8"));
}

function writeUsers(users) {
  ensureDataFile();
  fs.writeFileSync(usersFile, JSON.stringify(users, null, 2), "utf8");
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(password, salt, 120000, 64, "sha512").toString("hex");
  return { salt, hash };
}

function verifyPassword(password, user) {
  const candidate = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(candidate.hash, "hex"), Buffer.from(user.passwordHash, "hex"));
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("صيغة الطلب غير صحيحة."));
      }
    });
    req.on("error", reject);
  });
}

function publicUser(user) {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    childName: user.childName,
    email: user.email,
    phone: user.phone,
  };
}

async function handleApi(req, res) {
  try {
    const body = await readBody(req);
    const users = readUsers();

    if (req.url === "/api/register" && req.method === "POST") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const role = body.role === "teacher" ? "teacher" : "parent";
      const name = String(body.name || "").trim();
      const phone = String(body.phone || "").trim();
      const childName = String(body.childName || "").trim();

      if (!name || !email.includes("@") || !phone || !password || (role === "parent" && !childName)) {
        return sendJson(res, 400, { message: "يرجى تعبئة بيانات الحساب المطلوبة." });
      }

      if (users.some((user) => user.email === email && user.role === role)) {
        return sendJson(res, 409, { message: "هذا الحساب موجود مسبقاً على السيرفر." });
      }

      const passwordData = hashPassword(password);
      const user = {
        id: crypto.randomUUID(),
        role,
        name,
        childName,
        email,
        phone,
        salt: passwordData.salt,
        passwordHash: passwordData.hash,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      writeUsers(users);
      return sendJson(res, 201, { message: "تم إنشاء الحساب.", user: publicUser(user) });
    }

    if (req.url === "/api/login" && req.method === "POST") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const role = body.role === "teacher" ? "teacher" : "parent";
      const user = users.find((item) => item.email === email && item.role === role);

      if (!user || !verifyPassword(password, user)) {
        return sendJson(res, 401, { message: "الحساب غير موجود أو كلمة المرور غير صحيحة." });
      }

      return sendJson(res, 200, { message: "تم تسجيل الدخول.", user: publicUser(user) });
    }

    return sendJson(res, 404, { message: "API غير موجود." });
  } catch (error) {
    return sendJson(res, 500, { message: error.message || "حدث خطأ في السيرفر." });
  }
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  const pathname = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const filePath = path.normalize(path.join(root, pathname));

  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    sendJson(res, 204, {});
    return;
  }

  if (req.url.startsWith("/api/")) {
    handleApi(req, res);
    return;
  }
  serveStatic(req, res);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`منصة أهل الأثر تعمل على http://127.0.0.1:${port}`);
});
