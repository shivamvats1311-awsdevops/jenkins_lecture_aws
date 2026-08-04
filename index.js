const express = require('express');
const app = express();
const port = process.env.PORT || 5000;

app.get('/', (req, res) => {
  res.send('Hello from my very own Jenkins automated pipeline!');
});

app.listen(port, () => {
  console.log(`App running on port ${port}`);
});
