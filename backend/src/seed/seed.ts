import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { disposableTarget, requireDisposableMarker, beginDemoSeed, completeDemoSeed, TEST_MARKER_COLLECTION } from '../testing/disposableDatabase.js';

import University from "../models/University.js";
import Faculty from "../models/Faculty.js";
import Department from "../models/Department.js";
import Course from "../models/Course.js";
import Batch from "../models/Batch.js";
import AcademicClass from "../models/AcademicClass.js";
import Subject from "../models/Subject.js";
import User from "../models/User.js";
import Lecturer from "../models/Lecturer.js";
import Student from "../models/Student.js";
import Timetable from "../models/Timetable.js";
import Attendance from "../models/Attendance.js";
import Assignment from "../models/Assignment.js";
import AssignmentSubmission from "../models/AssignmentSubmission.js";
import PracticalExercise from "../models/PracticalExercise.js";
import PracticalSubmission from "../models/PracticalSubmission.js";
import LearningResource from "../models/LearningResource.js";
import Grade from "../models/Grade.js";
import Feedback from "../models/Feedback.js";
import HarassmentReport from "../models/HarassmentReport.js";
import Announcement from "../models/Announcement.js";
import Notification from "../models/Notification.js";

// Fail before connecting. The demo seed may only use an already claimed,
// isolated Phase 1 database; an ordinary application .env is never loaded.
const target = disposableTarget();

async function seed() {
    try {
        await mongoose.connect(target.uri, { dbName: target.database, autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 });
        await requireDisposableMarker(mongoose.connection, target);

        console.log("MongoDB connected");

        // Never clear existing records. A completed seed is a no-op on rerun;
        // partial/foreign data requires a fresh disposable target, not deletion.

        const db = mongoose.connection.db!;
        if (!await beginDemoSeed(mongoose.connection, target)) {
            console.log('Demo seed already completed; existing records retained.');
            await mongoose.disconnect();
            return;
        }
        const collections = await db.listCollections({}, { nameOnly: true }).toArray();
        for (const collection of collections) {
            if (collection.name !== TEST_MARKER_COLLECTION && await db.collection(collection.name).findOne({})) {
                throw new Error('Refusing to seed a non-empty disposable database. Existing records were retained.');
            }
        }


        const universityA = await University.create({
            name: "ABC University",
            code: "ABCU",
            email: "info@abcu.edu",
            phone: "+94 11 2345678",
            address: "Colombo",
            country: "Sri Lanka",
            status: "active",
        });

        const universityB = await University.create({
            name: "XYZ University",
            code: "XYZU",
            email: "info@xyzu.edu",
            phone: "+94 21 2345678",
            address: "Jaffna",
            country: "Sri Lanka",
            status: "active",
        });


        const computingFaculty = await Faculty.create({
            universityId: universityA._id,
            name: "Faculty of Computing",
            code: "FOC",
        });

        const businessFaculty = await Faculty.create({
            universityId: universityA._id,
            name: "Faculty of Business",
            code: "FOB",
        });


        const softwareDepartment = await Department.create({
            universityId: universityA._id,
            facultyId: computingFaculty._id,
            name: "Department of Software Engineering",
            code: "SE",
        });

        const informationTechnologyDepartment =
            await Department.create({
                universityId: universityA._id,
                facultyId: computingFaculty._id,
                name: "Department of Information Technology",
                code: "IT",
            });


        const softwareCourse = await Course.create({
            universityId: universityA._id,
            departmentId: softwareDepartment._id,
            name: "BEng Software Engineering",
            code: "BENG-SE",
            durationYears: 4,
        });

        const itCourse = await Course.create({
            universityId: universityA._id,
            departmentId: informationTechnologyDepartment._id,
            name: "BSc Information Technology",
            code: "BSC-IT",
            durationYears: 3,
        });


        const softwareBatch = await Batch.create({
            universityId: universityA._id,
            courseId: softwareCourse._id,
            name: "2026 Intake",
            academicYear: "2026/2027",
        });

        const itBatch = await Batch.create({
            universityId: universityA._id,
            courseId: itCourse._id,
            name: "2026 Intake",
            academicYear: "2026/2027",
        });


        const softwareClassA = await AcademicClass.create({
            universityId: universityA._id,
            batchId: softwareBatch._id,
            name: "SE Class A",
            semester: 1,
        });

        const softwareClassB = await AcademicClass.create({
            universityId: universityA._id,
            batchId: softwareBatch._id,
            name: "SE Class B",
            semester: 1,
        });


        const softwareEngineeringSubject = await Subject.create({
            universityId: universityA._id,
            courseId: softwareCourse._id,
            code: "SE601",
            name: "Software Engineering",
            semester: 1,
            credits: 20,
        });

        const databaseSubject = await Subject.create({
            universityId: universityA._id,
            courseId: softwareCourse._id,
            code: "DB601",
            name: "Database Systems",
            semester: 1,
            credits: 20,
        });

        const webDevelopmentSubject = await Subject.create({
            universityId: universityA._id,
            courseId: softwareCourse._id,
            code: "WD601",
            name: "Web Application Development",
            semester: 1,
            credits: 20,
        });


        const hashedPassword = await bcrypt.hash(
            "Password123!",
            10
        );


        const superAdmin = await User.create({
            universityId: null,
            firstName: "System",
            lastName: "Administrator",
            email: "superadmin@echoclass.com",
            password: hashedPassword,
            role: "super_admin",
            status: "active",
        });


        const universityAdmin = await User.create({
            universityId: universityA._id,
            firstName: "University",
            lastName: "Administrator",
            email: "admin@abcu.edu",
            password: hashedPassword,
            role: "university_admin",
            status: "active",
        });


        const lecturerUser1 = await User.create({
            universityId: universityA._id,
            firstName: "Nimal",
            lastName: "Perera",
            email: "nimal.perera@abcu.edu",
            password: hashedPassword,
            role: "lecturer",
            status: "active",
        });

        const lecturer1 = await Lecturer.create({
            universityId: universityA._id,
            userId: lecturerUser1._id,
            departmentId: softwareDepartment._id,
            lecturerId: "LEC001",
            designation: "Senior Lecturer",
        });

        const lecturerUser2 = await User.create({
            universityId: universityA._id,
            firstName: "Kavitha",
            lastName: "Raj",
            email: "kavitha.raj@abcu.edu",
            password: hashedPassword,
            role: "lecturer",
            status: "active",
        });

        const lecturer2 = await Lecturer.create({
            universityId: universityA._id,
            userId: lecturerUser2._id,
            departmentId: softwareDepartment._id,
            lecturerId: "LEC002",
            designation: "Lecturer",
        });


        const students = [];
        const studentUsers = [];

        for (let i = 1; i <= 20; i++) {
            const number = i.toString().padStart(3, "0");

            const studentUser = await User.create({
                universityId: universityA._id,
                firstName: `Student`,
                lastName: number,
                email: `student${number}@abcu.edu`,
                password: hashedPassword,
                role: "student",
                status: "active",
            });

            const student = await Student.create({
                universityId: universityA._id,
                userId: studentUser._id,
                departmentId: softwareDepartment._id,
                courseId: softwareCourse._id,
                batchId: softwareBatch._id,
                classId:
                    i <= 10
                        ? softwareClassA._id
                        : softwareClassB._id,
                studentId: `STU${number}`,
                registrationNo: `DEMO-REG${number}`,
            });

            studentUsers.push(studentUser);
            students.push(student);
        }


        await Timetable.create([
            {
                universityId: universityA._id,
                classId: softwareClassA._id,
                subjectId: softwareEngineeringSubject._id,
                lecturerId: lecturer1._id,
                day: "Monday",
                startTime: "09:00",
                endTime: "11:00",
                room: "Lab 01",
            },
            {
                universityId: universityA._id,
                classId: softwareClassA._id,
                subjectId: databaseSubject._id,
                lecturerId: lecturer2._id,
                day: "Tuesday",
                startTime: "10:00",
                endTime: "12:00",
                room: "Room 201",
            },
            {
                universityId: universityA._id,
                classId: softwareClassA._id,
                subjectId: webDevelopmentSubject._id,
                lecturerId: lecturer1._id,
                day: "Thursday",
                startTime: "13:00",
                endTime: "15:00",
                room: "Lab 03",
            },
        ]);


        for (let i = 0; i < students.length; i++) {
            await Attendance.create({
                universityId: universityA._id,
                studentId: students[i]._id,
                subjectId: softwareEngineeringSubject._id,
                lecturerId: lecturer1._id,
                date: new Date("2026-08-03"),
                status:
                    i % 6 === 0
                        ? "absent"
                        : i % 5 === 0
                            ? "late"
                            : "present",
            });
        }


        const assignment = await Assignment.create({
            universityId: universityA._id,
            subjectId: softwareEngineeringSubject._id,
            classId: softwareClassA._id,
            lecturerId: lecturer1._id,
            title: "Software Requirements Assignment",
            description:
                "Prepare a Software Requirements Specification document.",
            dueDate: new Date("2026-09-01"),
            totalMarks: 100,
        });


        for (let i = 0; i < 10; i++) {
            const marks = 55 + i * 4;

            await AssignmentSubmission.create({
                universityId: universityA._id,
                assignmentId: assignment._id,
                studentId: students[i]._id,
                fileUrl: `/uploads/assignments/student-${i + 1
                    }.pdf`,
                submittedAt: new Date("2026-08-25"),
                marks,
                feedback:
                    marks >= 70
                        ? "Very good submission."
                        : "Good attempt. Some areas can be improved.",
            });
        }


        const practicalExercise =
            await PracticalExercise.create({
                universityId: universityA._id,
                subjectId: webDevelopmentSubject._id,
                classId: softwareClassA._id,
                lecturerId: lecturer1._id,
                title: "React CRUD Practical",
                description:
                    "Develop a basic CRUD application using React.",
                instructions:
                    "Create add, view, update and delete functionality.",
                dueDate: new Date("2026-09-05"),
                totalMarks: 100,
                status: "published",
            });


        for (let i = 0; i < 8; i++) {
            await PracticalSubmission.create({
                universityId: universityA._id,
                practicalExerciseId: practicalExercise._id,
                studentId: students[i]._id,
                fileUrl: `/uploads/practicals/student-${i + 1
                    }.zip`,
                submittedAt: new Date("2026-09-01"),
                marks: 60 + i * 4,
                feedback: "Practical completed successfully.",
                status: "graded",
            });
        }


        await LearningResource.create([
            {
                universityId: universityA._id,
                subjectId: softwareEngineeringSubject._id,
                classId: softwareClassA._id,
                lecturerId: lecturer1._id,
                title: "Software Requirements Lecture Notes",
                description:
                    "Lecture notes covering software requirements.",
                resourceType: "pdf",
                fileUrl:
                    "/uploads/resources/software-requirements.pdf",
                isPublished: true,
            },
            {
                universityId: universityA._id,
                subjectId: databaseSubject._id,
                classId: softwareClassA._id,
                lecturerId: lecturer2._id,
                title: "MongoDB Introduction",
                description:
                    "Introduction to document databases and MongoDB.",
                resourceType: "link",
                externalUrl:
                    "https://www.mongodb.com/docs/",
                isPublished: true,
            },
        ]);


        for (let i = 0; i < 10; i++) {
            const marks = 55 + i * 4;

            await Grade.create({
                universityId: universityA._id,
                studentId: students[i]._id,
                subjectId: softwareEngineeringSubject._id,
                marks,
                grade:
                    marks >= 80
                        ? "A+"
                        : marks >= 70
                            ? "A"
                            : marks >= 60
                                ? "B"
                                : marks >= 50
                                    ? "C"
                                    : "F",
            });
        }


        await Feedback.create([
            {
                universityId: universityA._id,
                lecturerId: lecturer1._id,
                subjectId: softwareEngineeringSubject._id,
                classId: softwareClassA._id,
                rating: 5,
                teachingQuality: 5,
                communication: 4,
                comments:
                    "The lectures were clear and well structured.",
                isAnonymous: true,
                academicYear: "2026/2027",
                semester: 1,
            },
            {
                universityId: universityA._id,
                lecturerId: lecturer1._id,
                subjectId: softwareEngineeringSubject._id,
                classId: softwareClassA._id,
                rating: 4,
                teachingQuality: 4,
                communication: 4,
                comments:
                    "More practical examples would be helpful.",
                isAnonymous: true,
                academicYear: "2026/2027",
                semester: 1,
            },
        ]);


        await HarassmentReport.create({
            universityId: universityA._id,
            reportedByUserId: studentUsers[0]._id,
            category: "bullying",
            subject: "Repeated inappropriate behaviour",
            description:
                "A confidential sample report created for system testing.",
            incidentDate: new Date("2026-07-25"),
            evidenceUrls: [],
            status: "under_review",
            adminNotes:
                "Report received and assigned for review.",
            isConfidential: true,
        });


        const announcement =
            await Announcement.create({
                universityId: universityA._id,
                createdByUserId: universityAdmin._id,
                title: "Semester One Examination Schedule",
                message:
                    "The semester examination schedule will be published next week.",
                targetRoles: ["lecturer", "student"],
                priority: "high",
                publishedAt: new Date(),
            });

        await Announcement.create({
            universityId: universityA._id,
            createdByUserId: lecturerUser1._id,
            title: "Assignment Reminder",
            message:
                "Software Requirements Assignment must be submitted before the deadline.",
            targetRoles: ["student"],
            targetClassId: softwareClassA._id,
            priority: "normal",
            publishedAt: new Date(),
        });


        const notifications = [];

        for (let i = 0; i < 10; i++) {
            notifications.push({
                universityId: universityA._id,
                userId: studentUsers[i]._id,
                title: "New Assignment",
                message:
                    "A new Software Requirements assignment has been published.",
                type: "assignment",
                relatedEntityId: assignment._id,
                isRead: i % 2 === 0,
            });
        }

        notifications.push({
            universityId: universityA._id,
            userId: lecturerUser1._id,
            title: "New Announcement",
            message:
                "A university announcement has been published.",
            type: "announcement",
            relatedEntityId: announcement._id,
            isRead: false,
        });

        await Notification.insertMany(notifications);
        await completeDemoSeed(mongoose.connection, target);


        console.log("------------------------------------");
        console.log("ECHO CLASS seed completed successfully");
        console.log("------------------------------------");
        console.log("Universities: 2");
        console.log("Faculties: 2");
        console.log("Departments: 2");
        console.log("Courses: 2");
        console.log("Batches: 2");
        console.log("Classes: 2");
        console.log("Subjects: 3");
        console.log("Lecturers: 2");
        console.log("Students: 20");
        console.log("Assignments: 1");
        console.log("Practical Exercises: 1");
        console.log("Learning Resources: 2");
        console.log("Feedback Records: 2");
        console.log("Harassment Reports: 1");
        console.log("Announcements: 2");
        console.log("------------------------------------");

        console.log("Test accounts:");
        console.log(
            "Super Admin: superadmin@echoclass.com"
        );
        console.log("University Admin: admin@abcu.edu");
        console.log(
            "Lecturer: nimal.perera@abcu.edu"
        );
        console.log("Student: student001@abcu.edu");
        console.log("Password: Password123!");
        console.log("------------------------------------");

        await mongoose.disconnect();

        console.log("MongoDB disconnected");
    } catch (error) {
        console.error("Seed failed:", error);

        await mongoose.disconnect().catch(() => { });

        process.exit(1);
    }
}

seed();
