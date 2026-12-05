import express from "express";
import path from "path";
import fileUpload from "express-fileupload";
import { fileURLToPath } from "url";
import productRouter from "./src/routes/productRouter.js"
import userRouter from "./src/routes/userRouter.js"

import connectDB from "./src/config/db.js";

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
app.use(express.json())
app.use(fileUpload({}))
app.use('/files' , express.static(path.resolve(__dirname,"files")))
connectDB()

const PORT = 6000;

app.use("/api/products" , productRouter )
app.use("/api" , userRouter )

app.listen(PORT, () => {
    console.log("Сервер успешно запущен: " + PORT);
})
