require("dotenv").config();
const express = require("express");
const multer = require("multer");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const { s3 } = require("./config/aws");
const { PutObjectCommand } = require("@aws-sdk/client-s3");

const appointmentModel = require("./models/appointmentModel");

const app = express();

/* ===== CONFIG ===== */
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

const upload = multer({ storage: multer.memoryStorage() });

/* ===== VALIDATE ===== */
function validate(data) {
  const fee = Number(data.fee);

  if (!data.patientName || !data.doctorName) {
    return "Tên bệnh nhân và bác sĩ không được rỗng";
  }

  if (fee <= 0 || isNaN(fee)) {
    return "Phí phải > 0";
  }

  const selectedDate = new Date(data.appointmentDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (selectedDate < today) {
    return "Ngày khám không được nhỏ hơn hôm nay";
  }

  const validStatus = ["Pending", "Confirmed", "Done", "Cancelled"];
  if (!validStatus.includes(data.status)) {
    return "Status không hợp lệ";
  }

  return null;
}

/* ===== UPLOAD S3 ===== */
async function uploadToS3(file) {
  if (!file) return "";

  const key = Date.now() + "-" + file.originalname;

  await s3.send(new PutObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: key,
    Body: file.buffer,
    ContentType: file.mimetype
  }));

  return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${key}`;
}

/* ===== HOME + SEARCH + LOGIC ===== */
app.get("/", async (req, res) => {
  try {
    let data = await appointmentModel.getAll();
    const keyword = req.query.keyword || "";

    // SEARCH
    if (keyword) {
      data = data.filter(x =>
        x.patientName.toLowerCase().includes(keyword.toLowerCase()) ||
        x.doctorName.toLowerCase().includes(keyword.toLowerCase())
      );
    }

    // ===== STATS =====
    const stats = {
      Pending: 0,
      Confirmed: 0,
      Done: 0,
      Cancelled: 0
    };

    let totalFee = 0;

    data.forEach(x => {
      if (stats[x.status] !== undefined) {
        stats[x.status]++;
      }

      if (x.status !== "Cancelled") {
        totalFee += Number(x.fee);
      }
    });

    // QUAN TRỌNG: TRUYỀN stats
    res.render("index", { data, stats, totalFee });

  } catch (err) {
    console.error(err);
    res.send("Lỗi load dữ liệu");
  }
});

/* ===== ADD ===== */
app.get("/add", (req, res) => {
  res.render("add");
});

app.post("/add", upload.single("image"), async (req, res) => {
  try {
    const error = validate(req.body);
    if (error) return res.send(error);

    const imageUrl = await uploadToS3(req.file);

    const item = {
      appointmentId: uuidv4(),
      patientName: req.body.patientName,
      doctorName: req.body.doctorName,
      specialty: req.body.specialty,
      appointmentDate: req.body.appointmentDate,
      fee: Number(req.body.fee),
      status: req.body.status,
      noteImageUrl: imageUrl,
      createdAt: new Date().toISOString()
    };

    await appointmentModel.create(item);
    res.redirect("/");

  } catch (err) {
    console.error(err);
    res.send("Lỗi thêm dữ liệu");
  }
});

/* ===== DETAIL ===== */
app.get("/detail/:id", async (req, res) => {
  try {
    const item = await appointmentModel.getById(req.params.id);
    res.render("detail", { item });
  } catch (err) {
    res.send("Không tìm thấy dữ liệu");
  }
});

/* ===== EDIT ===== */
app.get("/edit/:id", async (req, res) => {
  try {
    const item = await appointmentModel.getById(req.params.id);
    res.render("edit", { item });
  } catch (err) {
    res.send("Không tìm thấy dữ liệu");
  }
});

app.post("/edit/:id", upload.single("image"), async (req, res) => {
  try {
    const error = validate(req.body);
    if (error) return res.send(error);

    let imageUrl = req.body.oldImage;

    if (req.file) {
      imageUrl = await uploadToS3(req.file);
    }

    await appointmentModel.update(req.params.id, {
      patientName: req.body.patientName,
      doctorName: req.body.doctorName,
      specialty: req.body.specialty,
      appointmentDate: req.body.appointmentDate,
      fee: Number(req.body.fee),
      status: req.body.status,
      noteImageUrl: imageUrl
    });

    res.redirect("/");

  } catch (err) {
    console.error(err);
    res.send("Lỗi cập nhật");
  }
});

/* ===== DELETE ===== */
app.get("/delete/:id", async (req, res) => {
  try {
    await appointmentModel.remove(req.params.id);
    res.redirect("/");
  } catch (err) {
    res.send("Lỗi xóa");
  }
});

/* ===== START ===== */
app.listen(3000, () => {
  console.log("🚀 http://localhost:3000");
});