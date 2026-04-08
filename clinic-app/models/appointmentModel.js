const { docClient } = require("../config/aws");
const {
  PutCommand, ScanCommand, GetCommand,
  UpdateCommand, DeleteCommand
} = require("@aws-sdk/lib-dynamodb");

const TABLE = "ClinicAppointments";

exports.create = (data) =>
  docClient.send(new PutCommand({ TableName: TABLE, Item: data }));

exports.getAll = async () => {
  const res = await docClient.send(new ScanCommand({ TableName: TABLE }));
  return res.Items || [];
};

exports.getById = async (id) => {
  const res = await docClient.send(new GetCommand({
    TableName: TABLE,
    Key: { appointmentId: id }
  }));
  return res.Item;
};

exports.update = (id,data) =>
  docClient.send(new UpdateCommand({
    TableName: TABLE,
    Key: { appointmentId: id },
    UpdateExpression: `
      set patientName=:p, doctorName=:d, specialty=:s,
      appointmentDate=:a, fee=:f, #st=:st, noteImageUrl=:n
    `,
    ExpressionAttributeNames: { "#st":"status" },
    ExpressionAttributeValues: {
      ":p": data.patientName,
      ":d": data.doctorName,
      ":s": data.specialty,
      ":a": data.appointmentDate,
      ":f": Number(data.fee),
      ":st": data.status,
      ":n": data.noteImageUrl
    }
  }));

exports.remove = (id) =>
  docClient.send(new DeleteCommand({
    TableName: TABLE,
    Key: { appointmentId: id }
  }));