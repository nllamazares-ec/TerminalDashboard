// Los cuatro personajes en 3D. Cada función devuelve el personaje con todo lo suyo en "cuerpos" (Hulk, el piano, la moto, el dino).
import { crearAndy } from "./andy.js";
import { crearDante } from "./dante.js";
import { crearFran } from "./fran.js";
import { crearNico } from "./nico.js";

export const ELENCO = { Andy: crearAndy, Dante: crearDante, Fran: crearFran, Nico: crearNico };
