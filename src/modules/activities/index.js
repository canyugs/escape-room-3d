import data from './books.data.js';
import extras from './extras.data.js';
import { createBook } from './book.js';

export { createBook, PAGE_W, PAGE_H } from './book.js';
export { createDrawing, TOOLS, COLOURS } from './drawing.js';
export { extras };   // 雜誌、筆記本
export const books = data;   // 12 本：id book_01..book_12
export const openBook = id => { const b = data.find(x => x.id === id); return b ? createBook(b) : null; };
