# God Our Saviour Academy: website and school management system

Built by YusufTech. A public school website plus administrator, teacher and student portals for a school with **two branches** (Branch A and Branch B).

Stack: Next.js 14 (App Router, server actions), Prisma 5, Supabase Postgres, Supabase Storage (one private bucket), optional Resend email, deployed on Vercel.

## What is inside

**Public website:** Home (hero, welcome, mission and vision, levels, vocational highlights, why choose us, news, looping gallery slideshow, branch addresses), About (history, mission, vision, philosophy, approach, proprietors), Academics, Vocational training, Admissions (enquiry form with preferred branch and class), News, Gallery, Contact (both branches, phone links, maps), Portal login (teachers and students). The footer carries "Made by YusufTech". **There is no administrator button anywhere on the public site.**

**Administrator** (open `/admin/login` directly): branch selector (All Branches, Branch A, Branch B), live dashboard, students, teachers (branches and classes), classes, subjects, student attendance (view, correct, CSV export), **teacher attendance** (recorded by the admin with arrival time, CSV export), E-Library, results (approve, reject, publish), CBT, school fees, **payments and receipts**, outstanding balances, session and term, grading, branches and levels, applications, messages, announcements, gallery, vocational programmes, website content (including the school stamp), activity log.

**Teacher:** assigned classes, class attendance, PDF learning materials, results (draft, submit), CBT, PDF report sheets for approved results, and a read-only view of their own attendance (recorded by the admin).

**Student:** dashboard, E-Library (search, filter, preview, download), attendance (read only), published results with a downloadable PDF report sheet, **outstanding fees and electronic receipts**, CBT, profile.

## How the two branches work

* Branch A and Branch B are rows in the database. Their names, addresses and phone numbers can be edited in **Admin > Branches and levels**.
* Classes and subjects **belong to one branch**. Each branch has its own copy of the classes (Creche, KG 1, KG 2, Nursery One, Nursery Two, Primary 1-5, JSS 1-3, SS 1-3, Adult Education). **There are no class arms anywhere.**
* Every student belongs to a branch and a class of that same branch (the server refuses anything else).
* Attendance, learning materials and fee amounts store their branch. Results and CBT exams get their branch through their class.
* A teacher has one account and is explicitly authorised for one or both branches. The administrator then assigns the teacher to classes, and the teacher takes every subject of those classes (attendance, materials, results and CBT).
* Announcements can go to one branch or to both.
* Academic sessions and terms are shared by both branches.
* The admin branch selector only changes what the administrator is looking at. **Separation is enforced on the server** (`lib/branch.js`), not just hidden in the screen. Teachers and students can only reach records that match their own assignments, even if they edit a URL or call an action directly.

## Logins

* **Students:** username is the admission number in the school format `001/SURNAME` (typed by the administrator, unique across the whole school). The password starts as the surname (capital letters do not matter). Students are **not** forced to change it.
* **Teachers:** the administrator sets a login name and password. Teachers must choose a new password at first login.
* **Administrator:** created once by the seed (below).

## Set up

### 1. Supabase

1. Create a project at supabase.com.
2. **Project Settings > Database > Connection string**. Copy the **Transaction pooler** string into `DATABASE_URL` (add `?pgbouncer=true`) and the **Session pooler** string into `DIRECT_URL`.
3. **Storage > New bucket**. Name it `gosa-files`. Keep **Public bucket OFF** (private). This is the only bucket. Inside it the app uses the folders `site/`, `students/`, `teachers/` and `library/`.
4. **Project Settings > API**. Copy the Project URL into `SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_URL`. Copy the `anon` key into `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Copy the `service_role` key into `SUPABASE_SERVICE_ROLE_KEY`.
   **The service-role key is secret. Never put it in GitHub or in any `NEXT_PUBLIC_` variable.**

### 2. Environment variables

Copy `.env.example` to `.env` and fill it in (see the comments in that file). Generate `AUTH_SECRET` with:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` (at least 8 characters). They are only used once, by the seed.

### 3. Install, create the tables and seed

```
npm install
npx prisma db push
npm run db:seed
```

`prisma db push` creates the tables. It never deletes data without asking. The seed is safe to run again and never overwrites existing records. It creates:

* Branch A and Branch B with the addresses supplied by the school
* the seven academic levels and all classes for each branch
* a starter grading scale (A to F, CA 40 + Exam 60). **Review it in Admin > Grading.**
* the session 2026/2027 with 1st Term current. **Change it in Admin > Session and term if needed.**
* the three vocational programmes and the six gallery slides
* the first administrator

It does **not** create students, teachers, subjects or assignments. The school adds those by hand.

### 4. Run it on your computer first

```
npm run dev
```

Then run `npm run build` once. Fix anything it reports **before** pushing to GitHub, so Vercel only needs one deployment.

### 5. Deploy on Vercel

1. Push the project to GitHub (`.env` is ignored, never commit it). Put the project files at the **root** of the repository. If they sit inside a sub-folder (for example `gosa/`), set that folder as **Root Directory** in the Vercel project settings.
2. Import the repository in Vercel.
3. Add **all** the variables from `.env.example` under Settings > Environment Variables.
4. Deploy. The tables must already exist (step 3), because the build does not change the database.
5. Open `https://your-site/admin/login` and sign in.

## First things the administrator does

1. Admin > **Session and term**: confirm the current session and term.
2. Admin > **Subjects**: add the subjects for each branch.
3. Admin > **Classes**: open a class and tick its subjects.
4. Admin > **Teachers**: add a teacher, choose the branch(es), then tick the classes they teach.
5. Admin > **Students**: register pupils (branch, class, admission number `001/SURNAME`, passport photo).
6. Admin > **Website content**, **Gallery**, **Vocational**: update words and photos. Replacing the gallery photos with real photographs of the school needs no code change.
7. Admin > **Branches and levels**: edit branch details and the text on the Academics page.

## E-Library

Branch > Class > Subject > PDF. Only PDF files are accepted (limit set by `MAX_PDF_MB`). The browser uploads straight to the private bucket using a one-time permission from the server, then the server re-checks that the file really is a PDF before saving it. There is **no public link** to any PDF: previews and downloads go through `/api/library/...`, which checks who is asking (admin; the assigned teacher; or a student of the same branch and class, published materials only).

## Email (optional)

Add `RESEND_API_KEY` to enable admission notifications. Put the address that should receive them in Admin > Website content. Without a key, everything still works and messages are saved in the dashboard.

## Testing checklist

* Register a student in Branch A. Confirm it does not appear when Branch B is selected.
* Register a teacher for Branch B only. Confirm they cannot open a Branch A class (the address returns "not found").
* Upload a PDF as a teacher. Confirm students of that class can open it and students of another class or branch cannot (also try the `/api/library/<id>` address while logged in as the other student).
* Try uploading a renamed non-PDF file. It is refused.
* Mark attendance twice for the same class and date. Confirm there is one record per student.
* Enter results as a teacher, submit, approve and publish as admin. Confirm the student sees them only after publishing.
* Switch a student's portal OFF and confirm they cannot log in.
* Open `/admin/login`, then confirm there is no admin link on any public page.
* Set a class fee, record a part payment, and confirm the student's dashboard shows the balance and a receipt; record the rest and confirm it shows "No outstanding payments".
* Cancel a payment and confirm the receipt shows "Cancelled" and the balance returns.
* Switch a pupil with an unpaid earlier term OFF, log in as that pupil, and confirm the message shows earlier balance + new term fee = total.
* Record teacher attendance as admin and confirm the teacher sees it read-only.
* Upload a stamp and download a result sheet and a receipt to confirm it prints.

## Fees, payments and receipts

* **Class fees** (Admin > School fees) are set per class and per term, so each branch has its own amounts.
* **Payments** (Admin > Payments): the admin types in money actually received (amount, date, method, optional reference). There is no online payment.
* A payment always clears the **oldest unpaid term first**, then the next. A payment larger than the total balance is refused.
* Every payment creates a receipt numbered like `GOSA/2026/0001` (the counter restarts each year). Receipts appear on the student's portal (Fees and receipts) and can be downloaded as PDF by the student and the admin.
* A wrong entry is **cancelled with a reason**, never deleted. The receipt stays on record marked "Cancelled" and the balance goes back up.
* The student's dashboard shows the outstanding amount (split by term), or **"No outstanding payments"**. A pupil's portal can be ON while a balance is still owed. The ON/OFF switch is separate and always controlled by the admin.
* At the start of a term the admin can switch a whole branch or class OFF in one step (Admin > Students > Portal access for many students). A pupil whose portal is OFF sees, after entering the correct login details, one message that adds **earlier unpaid balances + the new term's fee** into a single total, and explains that the earlier balance is cleared first.
* If a pupil moves class, earlier terms keep the fee they were charged in the old class.
* Outstanding balances for everyone: Admin > Payments > Outstanding balances (with CSV download).

## Affective and psychomotor traits

* Every result sheet carries the **Affective traits**, **Psychomotor traits**, the **rating scale** (5 to 1) and two comments: the **Class teacher's remark** and the **Headmaster/Headmistress' comment**.
* The starting traits are Punctuality, Attendance, Neatness, Politeness, Relationship with others, Perseverance (affective) and Handwriting, Games, Sports, Drawing & Painting, Craft, Musical skills (psychomotor). The admin can rename, add, reorder or hide traits and edit the scale in **Admin > Report traits**. Both branches use the same list.
* Class teachers rate each pupil from 5 to 1 for the current term under **My classes > Traits and remarks** (only for classes assigned to them). The admin can do the same under Classes > Traits and class teacher remarks. A trait left "Not rated" prints as "-".
* The Headmaster/Headmistress' comment is entered by the admin on the class page.
* Traits and the scale also show on the student's Check results page and in the PDF.
* Hiding a trait (instead of deleting it) keeps old result sheets correct.

## School stamp

Upload the stamp in **Admin > Website content > School stamp** (a PNG with a transparent background works best). It is printed on the result sheets (beside the principal's signature) and on payment receipts. Until a stamp is uploaded, nothing is printed.

## Teacher attendance

Recorded by the administrator only (Admin > Teacher attendance). Choose the branch and day, then mark each teacher Present, Late or Absent and type the time they arrived. Teachers see their own record read-only under My attendance.

## Updating an existing installation

After replacing the project files, run `npx prisma db push` once against your database. It only adds the new tables; nothing is deleted. Then redeploy. If you prefer SQL, run the `update-v3.sql` and `update-v4.sql` files from the Supabase SQL Editor instead.

## Notes

* The two statements of mission and vision are kept exactly as supplied by the school. Check their wording in Admin > Website content.
* The tables are created with `prisma db push`. When you want migration files, run `npx prisma migrate dev --name init` once on a copy of the database.
