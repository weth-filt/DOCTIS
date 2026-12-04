const mongoose = require("mongoose");
module.exports = mongoose.model("DoctorCapacity", require("./capacitySchema")("doctorId", "User"));
