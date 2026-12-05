import { Router } from "express";
import productController from "../controllers/productController.js";
import auth from "../middleware/auth.js";

const router = Router();

router.get("/" , productController.getProducts)
router.get("/:id" , productController.getProduct)
router.post("/" , auth.authUser , productController.createProduct)
router.patch("/:id" , auth.authUser , productController.patchProduct)
router.delete("/:id" , auth.authUser , productController.deleteProduct)

export default router;
