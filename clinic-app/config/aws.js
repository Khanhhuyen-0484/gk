const { S3Client } = require("@aws-sdk/client-s3");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");
require("dotenv").config();

const dynamo = new DynamoDBClient({
  region: process.env.AWS_REGION,
  credentials:{
    accessKeyId:process.env.AWS_ACCESS_KEY,
    secretAccessKey:process.env.AWS_SECRET_KEY
  }
});

const docClient = DynamoDBDocumentClient.from(dynamo);

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials:{
    accessKeyId:process.env.AWS_ACCESS_KEY,
    secretAccessKey:process.env.AWS_SECRET_KEY
  }
});

module.exports = { docClient, s3 };