import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./dev.db" }),
});

type Seed = [string, string | null, string, string, "INQUIRY" | "ONBOARDING" | "ACTIVE" | "CHURNED", string, string | null, string, string, string];

// All fictional.
const patients: Seed[] = [
  ["Maya", "Rose", "Alvarez", "2014-03-12", "ACTIVE", "412 Maple Ave", null, "Austin", "TX", "78701"],
  ["Ethan", null, "Brooks", "2016-08-30", "ONBOARDING", "88 Harbor St", "Apt 4B", "Portland", "OR", "97201"],
  ["Priya", "Anjali", "Chandra", "2012-11-05", "ACTIVE", "1500 Lakeview Dr", null, "Chicago", "IL", "60614"],
  ["Noah", "James", "Donovan", "2018-01-22", "INQUIRY", "27 Birch Ln", null, "Boston", "MA", "02108"],
  ["Sofia", null, "Esposito", "2015-06-17", "ACTIVE", "903 Sunset Blvd", "Unit 12", "Los Angeles", "CA", "90026"],
  ["Liam", "Michael", "Fitzgerald", "2013-09-09", "CHURNED", "56 Oak Ct", null, "Denver", "CO", "80203"],
  ["Amara", null, "Okafor", "2017-04-02", "ONBOARDING", "710 Peachtree Rd", null, "Atlanta", "GA", "30309"],
  ["Lucas", "Daniel", "Nguyen", "2011-12-14", "ACTIVE", "2201 Pine St", "Apt 9", "Seattle", "WA", "98101"],
  ["Hannah", "Grace", "Kowalski", "2019-02-28", "INQUIRY", "34 Elm Way", null, "Madison", "WI", "53703"],
  ["Mateo", null, "Ramirez", "2014-10-19", "ACTIVE", "615 Canal St", null, "New Orleans", "LA", "70130"],
  ["Zoe", "Elise", "Whitaker", "2016-05-07", "CHURNED", "18 Prospect Hill", null, "Burlington", "VT", "05401"],
  ["Jamal", "Terrence", "Powell", "2010-07-25", "ACTIVE", "4400 Biscayne Blvd", "Apt 210", "Miami", "FL", "33137"],
  ["Chloe", null, "Tanaka", "2015-03-03", "ONBOARDING", "77 Cherry Blossom Ln", null, "San Jose", "CA", "95112"],
  ["Oliver", "Wade", "Sinclair", "2013-01-16", "INQUIRY", "320 Granite Rd", null, "Salt Lake City", "UT", "84101"],
  ["Isabella", "Marie", "Duarte", "2018-11-11", "ACTIVE", "951 Mesa Verde Dr", null, "Phoenix", "AZ", "85004"],
];

async function main() {
  await db.patient.deleteMany();
  await db.patient.createMany({
    data: patients.map(([firstName, middleName, lastName, dob, status, street, street2, city, state, zip]) => ({
      firstName, middleName, lastName, dateOfBirth: new Date(`${dob}T00:00:00Z`), status, street, street2, city, state, zip,
    })),
  });
  console.log(`Seeded ${patients.length} patients`);
}

main().finally(() => db.$disconnect());
