import { createApp } from './app';

createApp().then((app) => app.listen(3000, process.env.HOST ?? '127.0.0.1'));
