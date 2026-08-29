const app = require("./app");
const startExpireFuelRequestsJob = require("./jobs/expireFuelRequestsJob");

const PORT = process.env.PORT || 5000;

startExpireFuelRequestsJob();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
