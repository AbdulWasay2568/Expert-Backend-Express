import { Router } from 'express';
import * as usersController from '../controllers/users.controller';
import { validate } from '../middlewares/validation.middleware';
import {
  createUserSchema,
  updateUserSchema,
  getUserByIdSchema,
  deleteUserSchema,
} from '../validations/schemas';

const usersRouter = Router();


usersRouter.post('/', validate(createUserSchema), usersController.createUser);

usersRouter.get('/', usersController.getAllUsers);
usersRouter.get('/:id', validate(getUserByIdSchema), usersController.getUserById);
usersRouter.put('/:id', validate(updateUserSchema), usersController.updateUser);
usersRouter.delete('/:id', validate(deleteUserSchema), usersController.deleteUser);

export default usersRouter; 