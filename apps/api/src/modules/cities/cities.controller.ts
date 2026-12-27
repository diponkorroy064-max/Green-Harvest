import type { Request, Response } from 'express';
import type { CityIdParams, CreateCityInput, UpdateCityInput } from './cities.schema.js';
import { createCity, deactivateCity, listPublicCities, updateCity } from './cities.service.js';

export async function listPublicCitiesController(_req: Request, res: Response): Promise<void> {
  const cities = await listPublicCities();
  res.status(200).json({ cities });
}

export async function createCityController(req: Request, res: Response): Promise<void> {
  const input = req.validated?.body as CreateCityInput;
  const city = await createCity(input);
  res.status(201).json({ city });
}

export async function updateCityController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as CityIdParams;
  const input = req.validated?.body as UpdateCityInput;
  const city = await updateCity(id, input);
  res.status(200).json({ city });
}

export async function deactivateCityController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as CityIdParams;
  const city = await deactivateCity(id);
  res.status(200).json({ city });
}
