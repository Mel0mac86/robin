import { rng } from '../util.js';
Math.random = rng(4242); // il video deve venire identico a ogni esecuzione, anche se creato a pezzi
