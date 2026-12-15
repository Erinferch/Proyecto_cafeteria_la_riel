import { types } from 'pg';
// NUMERIC llega como string; lo convertimos a number
types.setTypeParser(1700, (v: string) => parseFloat(v));
