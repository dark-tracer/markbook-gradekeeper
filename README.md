# Remix of MarkBook Gradebook

Build a complete grade management web application called MarkBook using React, Supabase, and Tailwind CSS. The tagline is "Every mark, perfectly recorded." Below are the full requirements.

AUTHENTICATION & ROLES

Use Supabase Auth with Google Sign-In as the authentication method. After a user signs up for the first time, show a role selection screen before they reach the dashboard. Display two options as large selectable cards:

Class Teacher: "Oversee all subjects and generate reports for your class."

Subject Teacher: "Record and manage marks for your assigned subject."

Store the selected role in a profiles table in Supabase with fields: user_id, full_name, role (class_teacher or subject_teacher), created_at. The role selection screen must never appear again after the first login. Check on every login whether a profile exists and skip the screen if it does. Show a small role badge in the sidebar so the teacher always knows which role they are logged in as.

SHARED FEATURES FOR BOTH ROLES

Both Class Teachers and Subject Teachers have access to the following features:

Class Management:

Create new classes with a class name

View all classes in a dashboard as cards

Rename any class inline using a pencil icon next to the class name. Clicking the icon turns the name into an editable input. Press Enter or click a confirm checkmark to save. Press Escape to cancel. Show a toast notification on save. Empty or whitespace-only names must not be allowed. Character limit of 60.

Delete a class with a confirmation dialog

All student records and marks are deleted when a class is deleted

Student Management within each class:

Add students one by one or by pasting a list of names

Search and filter students by name within a class

Rename any student inline using the same pencil icon pattern described above. Renaming must never affect the student's marks or calculated results.

Delete a student with a confirmation dialog

Sorting students within a class:

Sort controls appear above the student list as toggle buttons

Sort options: Alphabetical A to Z, Alphabetical Z to A, Final Grade Highest to Lowest, Final Grade Lowest to Highest

Default sort is Alphabetical A to Z

Students without a calculated final grade appear at the bottom when sorting by grade regardless of direction

Active sort option is visually highlighted

Sort resets to default when the teacher leaves the page

SUBJECT CATEGORIES (CLASS TEACHER ONLY)

Class Teachers can create and manage subject categories for each class. Inside each class view, add a subject tab bar or dropdown above the marks table.

Add subjects by name (examples: Mathematics, English Language, Science, Computing, French, Creative Arts). Also allow a custom subject name to be typed in.

Rename any subject inline using the same pencil icon pattern

Delete a subject with a confirmation dialog. Deleting a subject also deletes all marks recorded under that subject for all students in the class.

Each subject has its own completely independent set of marks for every student. Marks entered under Mathematics are entirely separate from marks entered under English.

The currently selected subject tab is visually highlighted. The first subject is selected by default when opening a class.

Store subjects in a class_subjects table in Supabase with fields: id, class_id, subject_name, created_at

Subject Teachers do not have access to the subject category management feature. They see a single unified marks view per class.

MARKS CATEGORIES

Each student has the following mark categories. For Class Teachers, marks are recorded per subject per student. For Subject Teachers, marks are recorded per student with no subject separation.

Categories:

Classwork

Class Tests

Homework

Exam

For Classwork, Class Tests, and Homework, multiple score entries are allowed. Each entry requires two inputs: the student's score and the total possible marks for that entry (for example, 14 out of 20). Scores accumulate until the teacher triggers calculation manually.

For Exam, a single score entry is recorded out of 100.

All score entries can be deleted individually with a confirmation prompt.

ADJUSTABLE GRADING SCHEME

Add a Grading Scheme section inside a Settings page accessible from the sidebar. The teacher can adjust the following weights:

Classwork weight (default: 40)

Class Tests weight (default: 40)

Homework weight (default: 20)

Continuous Assessment percentage (default: 30%)

Exam percentage (default: 70%)

Validation rules that must always be enforced:

Classwork weight + Class Tests weight + Homework weight must equal 100

CA percentage + Exam percentage must equal 100

If either rule is violated, show an inline red warning and disable the Save button until corrected

Show a live preview as the teacher adjusts the values so they can see how the weights will affect the grading formula before saving.

Store the grading scheme in a settings table in Supabase with fields: id, user_id, classwork_weight, classtest_weight, homework_weight, ca_percentage, exam_percentage, updated_at. Each teacher has their own grading scheme. There should only ever be one row per user.

Add a Reset to Default button that restores all values to the original MarkBook defaults.

When the teacher saves a new grading scheme, all future calculations use the updated weights. Show a warning on the save confirmation: "Changing the grading scheme will affect all future calculations. Existing calculated results will not be automatically updated."

GRADE CALCULATIONS

Calculations are triggered when the teacher clicks a Calculate Averages button. Scores accumulate freely until this button is pressed.

The formula uses whatever weights the teacher has set in their grading scheme. Using the defaults as an example:

Classwork: (sum of classwork scores / sum of classwork total possible marks) x classwork_weight

Class Tests: (sum of class test scores / sum of class test total possible marks) x classtest_weight

Homework: (sum of homework scores / sum of homework total possible marks) x homework_weight

CA Total: Classwork converted + Class Tests converted + Homework converted (out of 100)

CA converted: CA Total x (ca_percentage / 100)

Exam converted: Exam score x (exam_percentage / 100)

Final Grade: CA converted + Exam converted (out of 100)

For Class Teachers, calculations are performed per subject per student. Each subject produces its own independent final grade for the student.

Store results in a calculated_results table in Supabase with fields: id, student_id, subject_id (nullable for subject teachers), classwork_converted, classtest_converted, homework_converted, ca_total, ca_converted, exam_converted, final_grade, calculated_at.

PRINTABLE STUDENT SUMMARY

Add a View Summary button to each student row. Clicking it opens a clean print-friendly full page view for that student.

The summary page includes:

Header:

App name: MarkBook

Student name

Class name

Subject name (for class teachers)

Term placeholder: Term 1, 2025

Marks table showing:

All individual score entries per category

Calculated average per category

Converted weighted score per category using the teacher's current grading scheme

CA Total out of 100

CA converted percentage

Exam score out of 100

Exam converted percentage

Final Grade out of 100

Footer:

Teacher remarks field (plain text, editable before printing)

Print button that triggers the browser print dialog

Close button that returns to the class view

Use CSS print media queries to hide all navigation, sidebars, and buttons when printing. The printed output must be clean enough to hand to a student or parent and must render cleanly in black and white.

ONBOARDING WALKTHROUGH

Show a full screen onboarding modal on first login only. Store a flag in Supabase to ensure it never appears again after being dismissed.

Five slides with smooth transitions:

Slide 1: MarkBook logo, heading "Welcome to MarkBook", subtext "Your smart grade management tool. Let us show you around in 60 seconds." Next button.

Slide 2: Heading "Create your classes", subtext "Start by creating a class and adding your students. Add them one by one or paste a full list."

Slide 3: Heading "Record marks easily", subtext "Enter scores for Classwork, Class Tests, Homework, and Exams. Add as many entries as you need. Scores are saved until you are ready to calculate."

Slide 4: Heading "How grades are calculated", subtext showing a clean visual summary of the default grading formula: Classwork (40) + Class Tests (40) + Homework (20) = CA out of 100 converted to 30%. Exam out of 100 converted to 70%. Final Grade = CA + Exam.

Slide 5: Heading "You are all set", subtext "Create your first class and start recording marks." Prominent Go to Dashboard button.

Include a progress indicator at the bottom showing which slide the user is on. Include a Skip link on every slide that closes the modal immediately.

ABOUT PAGE

Add an About page accessible from the sidebar. It should include:

Hero section with MarkBook logo and tagline: "Every mark, perfectly recorded."

One paragraph description of what MarkBook is

Six feature highlight cards in a grid: Create and manage classes, Add and search students, Record classwork homework and class test scores, Track exam scores separately, Auto-calculate weighted averages and final grades, Delete classes students or individual marks anytime

Grading breakdown section showing the default formula in a clean table or card layout

Built by section with: Name placeholder, Role: Computing Teacher, Quote: "I built MarkBook because grading should be the easy part of teaching." Optional profile photo placeholder.

Footer showing: MarkBook, v1.0.0, Built with React and Supabase

DATABASE SCHEMA

Tables required:

profiles: id, user_id, full_name, role, created_at

classes: id, user_id, name, created_at

students: id, class_id, name, created_at

class_subjects: id, class_id, subject_name, created_at

score_entries: id, student_id, subject_id (nullable), category (classwork, class_test, homework), score, total_possible, created_at

exam_scores: id, student_id, subject_id (nullable), score, created_at

calculated_results: id, student_id, subject_id (nullable), classwork_converted, classtest_converted, homework_converted, ca_total, ca_converted, exam_converted, final_grade, calculated_at

settings: id, user_id, classwork_weight, classtest_weight, homework_weight, ca_percentage, exam_percentage, updated_at

onboarding_completed: id, user_id, completed_at

UI AND GENERAL REQUIREMENTS

Dark sidebar navigation with card-based main content area

Mobile responsive layout

Toast notifications for all save, delete, rename, and calculation actions

Confirm before deleting any class, student, subject, or score entry

Colour coded final grades: green for 70 and above, amber for 50 to 69, red for below 50

All rename inputs have a 60 character limit and must reject empty or whitespace-only values

The app must match the MarkBook brand: primary colour #2563EB, clean flat design, Arial or system sans font

The favicon is a blue rounded square with a white book icon and a checkmark badge

Build this as a complete, fully working application with all features implemented, Supabase fully integrated with Row Level Security enabled on all tables, and a polished UI suitable for daily classroom use.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://markbook-gradekeeper.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/54df3f84-aa67-4fdb-8930-22402e4063b6).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
