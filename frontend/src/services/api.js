import axios from "axios";

const API_URL = "http://localhost:5000";

export const getSlots = () => {
  return axios.get(
    `${API_URL}/api/parking/available-count`
  );
};

export const parkVehicle = (data) => {
  return axios.post(
    `${API_URL}/api/parking/entry`,
    data
  );
};

export const exitVehicle = (data) => {
  return axios.post(
    `${API_URL}/api/parking/exit`,
    data
  );
};

export const getLogs = () => {
  return axios.get(
    `${API_URL}/api/logs`
  );
};