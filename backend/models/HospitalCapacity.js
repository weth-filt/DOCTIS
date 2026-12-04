const mongoose = require("mongoose");
module.exports = mongoose.model("HospitalCapacity", require("./capacitySchema")("hospitalId", "Hospital"));
