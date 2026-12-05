import Product from "../models/Product.js";
import fileService from "../services/fileService.js";

class ProductController {
    async createProduct(req, res) {
        try {
            const {title, brand, size, price, image, description} = req.body || {}
            let fileName = image || null

            if(req.files && req.files.image){
                fileName = await fileService.saveFile(req.files.image)
            }

            const newProduct = await Product.create({
                title, brand, size, price, image: fileName, description, userId: req.user._id
            })

            res.status(201).json(newProduct)
        } catch (error) {
            if (error.name === "ValidationError") {
                return res.status(400).json({ message: error.message })
            }
            res.status(500).json({ message: "Ошибка при добавлении товара: " + error.message })
        }
    }

    async getProducts(req, res){
        try {
          const products = await Product.find()
          res.json(products)
        } catch (error) {
          res.status(500).json({ message: "Ошибка при получении товаров" })
        }
      }

      async getProduct(req, res){
        try {
          const {id} = req.params
          const product = await Product.findById(id)

          if(!product){
            return res.status(404).json({ message: "Товар не найден" })
          }

          res.json(product)
        } catch (error) {
          if (error.name === "CastError") {
            return res.status(400).json({ message: "Неверный ID товара" })
          }
          res.status(500).json({ message: "Не удалось найти товар" })
        }
      }

      async patchProduct(req, res){
        try {
          const {id} = req.params
          const product = await Product.findOne({_id: id, userId: req.user._id})

          if(!product){
            return res.status(404).json({ message: "Товар не найден" })
          }

          const {title, brand, size, price, image, description} = req.body || {}

          if (title !== undefined) product.title = title
          if (brand !== undefined) product.brand = brand
          if (size !== undefined) product.size = size
          if (price !== undefined) product.price = price
          if (image !== undefined) product.image = image
          if (description !== undefined) product.description = description

          if(req.files && req.files.image){
            product.image = await fileService.saveFile(req.files.image)
          }

          await product.save()
          res.json(product)
        } catch (error) {
          if (error.name === "CastError" || error.name === "ValidationError") {
            return res.status(400).json({ message: error.message })
          }
          res.status(500).json({ message: "Не удалось изменить товар" })
        }
      }

      async deleteProduct(req, res){
        try {
          const {id} = req.params
          const product = await Product.findOneAndDelete({_id: id, userId: req.user._id})

          if(!product){
            return res.status(404).json({ message: "Товар не найден" })
          }

          res.json({ message: "Товар успешно удален" })
        } catch (error) {
          if (error.name === "CastError") {
            return res.status(400).json({ message: "Неверный ID товара" })
          }
          res.status(500).json({ message: "Ошибка при удалении товара" })
        }
      }
}

export default new ProductController();
