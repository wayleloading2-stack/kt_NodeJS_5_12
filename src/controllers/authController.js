import User from "../models/User.js";
import passwordService from "../services/passwordService.js";
import tokenService from "../services/tokenService.js";
import fileService from "../services/fileService.js";

class AuthController {
    async register(req, res) {
        try {
            const {name, email, password, avatar} = req.body || {};

            if (typeof name !== "string" || !name.trim() || typeof email !== "string" || !email.trim() || !password) {
                return res.status(400).json({ message: "Заполните все поля"})
            }

            if (typeof password !== "string" || password.length < 6) {
                return res.status(400).json({ message: "Пароль должен содержать минимум 6 символов" })
            }

            const condidate = await User.findOne({ email })

            if (condidate) {
                return res.status(400).json({ message: "Email занят"})
            }

            const hashPassword = await passwordService.hashPassword(password);
            let fileName = avatar || null

            if (req.files && req.files.avatar) {
                fileName = await fileService.saveFile(req.files.avatar)
            }

            const user = await User.create({
                name,
                email,
                password: hashPassword,
                avatar: fileName
            })

            const token = tokenService.generateToken(user._id);

            res.status(200).json({
                token,
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    avatar: user.avatar
                }
            })
        } catch (error) {
            if (error.code === 11000) {
                return res.status(400).json({ message: "Email занят" })
            }
            if (error.name === "ValidationError") {
                return res.status(400).json({ message: error.message })
            }
            res.status(500).json({ message: "Ошибка при регистрации" })
        }
    }

    async login(req, res) {
        try {
          const { email, password } = req.body || {};

          if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
            return res.status(400).json({ message: "Email и пароль обязательны" });
          }

          const user = await User.findOne({ email }).select("+password");

          if (!user) {
            return res.status(400).json({ message: "Неверные данные" });
          }

          const ok = await passwordService.comparePassword(password, user.password);

          if (!ok) {
            return res.status(400).json({ message: "Неверные данные" });
          }

          const token = tokenService.generateToken(user._id);

          res.json({
            token,
            user: {
              id: user._id,
              name: user.name,
              email: user.email,
              avatar: user.avatar
            },
          });
        } catch (err) {
          res.status(500).json({ message: "Ошибка при авторизации" });
        }
      }

      async getMe(req , res){
        const {_id , name , email , avatar} = req.user

        res.json({id: _id , name , email , avatar})
      }

      async patchMe(req, res){
        try {
          const {name, email, password, avatar} = req.body || {}
          const user = req.user

          if (email !== undefined) {
            if (typeof email !== "string" || !email.trim()) {
              return res.status(400).json({message: "Введите email"})
            }
            const condidate = await User.findOne({email, _id: {$ne: user._id}})
            if (condidate) {
              return res.status(400).json({message: "Email занят"})
            }
            user.email = email
          }

          if (name !== undefined) user.name = name
          if (avatar !== undefined) user.avatar = avatar

          if (password !== undefined) {
            if (typeof password !== "string" || password.length < 6) {
              return res.status(400).json({message: "Пароль должен содержать минимум 6 символов"})
            }
            user.password = await passwordService.hashPassword(password)
          }

          if (req.files && req.files.avatar) {
            user.avatar = await fileService.saveFile(req.files.avatar)
          }

          await user.save()

          res.json({id: user._id, name: user.name, email: user.email, avatar: user.avatar})
        } catch (error) {
          if (error.code === 11000) {
            return res.status(400).json({message: "Email занят"})
          }
          if (error.name === "ValidationError") {
            return res.status(400).json({message: error.message})
          }
          res.status(500).json({message: "Ошибка при изменении профиля"})
        }
      }
}

export default new AuthController();
