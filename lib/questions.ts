import type { Level, Point, Subject } from "./types.ts";

export const SUBJECTS: Record<Subject, { name: string; short: string }> = {
  os: { name: "Operating systems", short: "OS" },
  dbms: { name: "Databases", short: "DBMS" },
  java: { name: "Java", short: "Java" },
};

export type Question = { id: string; subject: Subject; level: Level; title: string; text: string; ideas: string[] };

const q = (id: string, subject: Subject, level: Level, title: string, text: string, ...ideas: string[]): Question => ({
  id, subject, level, title, text, ideas,
});

/** Each question carries the three ideas a good answer needs. Have a teacher check these before a class uses them. */
export const QUESTIONS: Question[] = [
  q("os1", "os", 1, "Process and thread", "What is the difference between a process and a thread?",
    "A process is a program that is running", "Threads run inside a process", "Threads of one process share its memory"),
  q("os2", "os", 1, "What an OS does", "What does an operating system do?",
    "It manages the hardware, such as the CPU and memory", "It lets programs run", "It sits between the user or programs and the hardware"),
  q("os3", "os", 2, "Deadlock", "What is a deadlock?",
    "Two or more processes are waiting for each other", "Each one holds a resource the other needs", "None of them can continue"),
  q("os4", "os", 2, "Virtual memory", "What is virtual memory?",
    "It lets programs use more memory than the RAM available", "Some of the data is kept on the disk", "Pages are moved between disk and RAM when needed"),
  q("os5", "os", 2, "Round robin", "How does round robin scheduling work?",
    "Each process gets a small fixed time slice", "When the time ends, the process goes to the back of the queue", "Every process gets a fair turn"),
  q("os6", "os", 3, "Thrashing", "What is thrashing?",
    "The system spends most of its time swapping pages", "It happens when processes do not have enough memory", "CPU work slows down because of it"),
  q("db1", "dbms", 1, "Primary key", "What is a primary key?",
    "It identifies each row in a table", "Its value must be unique", "It cannot be null"),
  q("db2", "dbms", 1, "Foreign key", "What is a foreign key?",
    "It is a column that refers to a key in another table", "It connects two tables", "It stops values that do not exist in the other table"),
  q("db3", "dbms", 2, "Normalisation", "Why do we normalise a database?",
    "To avoid storing the same data again and again", "To avoid mistakes when we insert, update or delete", "Large tables are split into smaller related tables"),
  q("db4", "dbms", 2, "ACID", "What do the ACID properties mean?",
    "A transaction completes fully or not at all", "Transactions running together do not disturb each other", "Saved data stays even after a crash"),
  q("db5", "dbms", 2, "Joins", "What is the difference between an inner join and a left join?",
    "An inner join returns only the rows that match in both tables", "A left join returns every row from the left table", "Where there is no match, a left join gives null"),
  q("db6", "dbms", 3, "Indexes", "How does an index help, and what does it cost?",
    "It makes searching faster", "It avoids reading the whole table", "It makes inserts and updates slower, or uses extra space"),
  q("ja1", "java", 1, "Class and object", "What is the difference between a class and an object?",
    "A class is a blueprint or template", "An object is an instance of a class", "Many objects can be made from one class"),
  q("ja2", "java", 1, "Inheritance", "What is inheritance?",
    "One class gets the fields and methods of another class", "It lets us reuse code", "The extends keyword is used"),
  q("ja3", "java", 2, "Overloading and overriding", "What is the difference between overloading and overriding?",
    "Overloading means the same method name with different parameters", "Overriding means a child class rewrites a parent method", "Overloading is decided at compile time and overriding at run time"),
  q("ja4", "java", 2, "Abstract class and interface", "What is the difference between an abstract class and an interface?",
    "A class can implement many interfaces but extend only one class", "An abstract class can have normal fields and constructors", "An interface describes what a class must do"),
  q("ja5", "java", 2, "Exceptions", "How does Java handle exceptions?",
    "Risky code goes inside a try block", "A catch block handles the error", "A finally block runs whether or not there was an error"),
  q("ja6", "java", 3, "Garbage collection", "How does garbage collection work in Java?",
    "It frees memory automatically", "It removes objects that nothing refers to any more", "The JVM decides when it runs"),
];

export const ideasAsPoints = (x: Question): Point[] => x.ideas.map((en, i) => ({ id: `p${i + 1}`, own: "", en }));

/** Next unseen question at this level, then the nearest level, then a repeat. */
export function pickQuestion(subject: Subject, level: Level, seen: string[]): Question {
  const pool = QUESTIONS.filter((x) => x.subject === subject);
  const fresh = pool.filter((x) => !seen.includes(x.id));
  return (fresh.length ? fresh : pool).toSorted((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level))[0];
}
