This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## MongoDB setup guide

This app uses Mongoose, so the database connection is controlled by the `MONGO_URI` environment variable.

### 1. Local MongoDB for testing

Use MongoDB locally first so you can develop without depending on the cloud.

1. Install MongoDB Community Edition and start the service.
2. Create a local database name such as `auth_nextjs`.
3. Copy the example environment file:

```bash
copy .env.example .env.local
```

4. Update `.env.local` with a local URI:

```env
MONGO_URI=mongodb://127.0.0.1:27017/pawbook
```

5. Start the app:

```bash
npm run dev
```

If MongoDB is running correctly, the app should connect successfully when the API routes are used.

### 2. Switch to MongoDB Atlas

Once local testing works, you can move to Atlas for shared or production-style testing.

1. Create a cluster in MongoDB Atlas.
2. Create a database user and allow access from your IP address.
3. Get the connection string from Atlas and replace your local URI in `.env.local`:

```env
MONGO_URI=mongodb+srv://<username>:<password>@cluster0.example.mongodb.net/auth_nextjs?retryWrites=true&w=majority
```

4. Restart the dev server:

```bash
npm run dev
```

### 3. Troubleshooting

- If you see a connection error, confirm that MongoDB is running locally.
- If Atlas fails, verify your username, password, cluster hostname, and network access.
- If the app starts but writes fail, make sure the database user has permission to read and write.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
