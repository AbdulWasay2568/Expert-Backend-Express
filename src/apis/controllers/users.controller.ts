import { Request, Response } from 'express';
import * as usersService from '../services/users.service';
import { asyncHandler } from '../utils/asyncHandler';
import { NotFoundError, ValidationError } from '../utils/errors';

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await usersService.createUser(req.body);
  res.status(201).json({ user });
});

export const getUserById = asyncHandler(async (req: Request, res: Response) => {
  const userId = Number(req.params.id);
  const user = await usersService.getUserById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  res.json({ user });
});

export const getAllUsers = asyncHandler(async (_req: Request, res: Response) => {
  const users = await usersService.getAllUsers();
  res.json({ users });
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const userId = Number(req.params.id);
  const user = await usersService.updateUser(userId, req.body);
  res.json({ user });
});

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  await usersService.deleteUser(Number(req.params.id));
  res.status(204).send();
});
