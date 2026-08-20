# Pawbook API Documentation

This document is the API plan and implementation contract for Pawbook. All API URLs begin with `/api` and return JSON. Protected routes require the HTTP-only `token` cookie created by login.

## Response conventions

- Successful reads and updates use `200` unless noted otherwise.
- A newly created feed post or comment uses `201`.
- `400` means invalid input or a request that cannot be completed.
- `401` means the user is not logged in or their session is invalid.
- `403` means the logged-in user is not permitted to perform the action.
- `404` means the requested resource does not exist.
- `409` means the request conflicts with current data (for example, liking the same post twice).
- `500` means an unexpected server or database error.

## Application pages

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/` | Landing page |
| GET | `/signup` | Registration page |
| GET | `/login` | Login page |
| GET | `/feed` | Authenticated following feed |
| GET | `/discover` | Authenticated user discovery page |
| GET | `/profile` | Logged-in user profile and notifications |
| GET | `/profile/:id` | Another registered user's public profile |

The page routes are rendered by Next.js. The API routes below supply their data.

## Authentication

### Register

`POST /api/users/signup`

Request body:

```json
{ "username": "mo", "email": "mo@example.com", "password": "secure-password" }
```

Success (`200`):

```json
{ "message": "User created successfully", "success": true, "savedUser": { "_id": "...", "username": "mo" } }
```

Errors: `400` for missing fields or an existing email; `500` for a server/database error.

### Login

`POST /api/users/login`

Request body:

```json
{ "email": "mo@example.com", "password": "secure-password" }
```

Success (`200`): sets the `token` HTTP-only cookie and returns:

```json
{ "message": "Login successful", "success": true }
```

Errors: `400` if the account does not exist or the password is invalid; `500` for a server error.

### Logout

`GET /api/users/logout`

Success (`200`): clears the `token` cookie and returns `{ "message": "Logout successful", "success": true }`.

Error: `500` if logout cannot be completed.

## Profile and discovery

### Current profile

`GET /api/users/profile` — authentication required.

Success (`200`) returns the account profile plus populated `followers`, `following`, and `adoptedDogs` lists. `adoptedDogs` contains profiles whose approved adoption request named the current user as adopter:

```json
{
  "user": {
    "_id": "...", "username": "mo", "email": "mo@example.com", "name": "Mo",
    "age": 3, "location": "Phoenix", "image": "/uploads/mo.png", "bio": "...",
    "followers": [{ "_id": "...", "username": "pip", "name": "Pip", "image": "" }],
    "following": [],
    "adoptedDogs": [{ "_id": "...", "username": "tina", "name": "Tina", "image": "" }]
  }
}
```

`PUT /api/users/profile` — authentication required. Accepts `{ "name", "age", "location", "image", "bio" }` and returns `{ "message": "Profile updated", "success": true }` (`200`).

Errors: `401` when unauthenticated; `500` for an unexpected error.

### Profile image upload

`POST /api/users/upload-image` — authentication required, `multipart/form-data` with an `image` file.

Success (`200`): `{ "url": "/uploads/timestamp-file.png", "success": true }`.

Errors: `400` if no image is sent; `401` if unauthenticated; `500` for upload/server errors.

### Public profile

`GET /api/users/profile/:id` — authentication required.

Success (`200`) returns the public profile, its `adopted` status, counts, follower/following account lists, and whether the current user follows that profile.

Errors: `401` if unauthenticated; `404` if the profile does not exist; `500` for an unexpected error.

### Discover users and follow actions

`GET /api/users/discover` — authentication required. Returns every registered Pawbook user, newest registrations first. Each record includes `isCurrentUser`, `isFollowing`, `adopted`, follower/following counts, and public profile data. The client displays this source in non-repeating batches of up to four users; its **More users** control refreshes this endpoint so accounts created after the page opened can appear.

`POST /api/users/discover` — authentication required. Follow or unfollow a user.

Request body:

```json
{ "targetId": "user-object-id", "follow": true }
```

Success (`200`): `{ "success": true }`. A new follow creates a `follow` notification for the target user; unfollowing removes it.

Errors: `400` for an invalid payload or self-follow; `401` if unauthenticated; `404` if either account cannot be found; `500` for an unexpected error.

### Follow totals

`GET /api/users/follow-stats` — authentication required.

Success (`200`): `{ "followers": 4, "following": 2 }`.

Errors: `401` if unauthenticated; `500` for an unexpected error.

## Feed

The feed contains only the current user's posts and posts authored by accounts they follow.

### Read feed

`GET /api/feed` — authentication required.

Success (`200`):

```json
{
  "currentUserId": "...",
  "posts": [{
    "id": "...", "body": "Park day!", "attachment": "/uploads/park.png", "createdAt": "...",
    "author": { "id": "...", "username": "mo", "name": "Mo", "image": "" },
    "likes": [{ "id": "...", "username": "pip", "name": "Pip", "image": "" }],
    "comments": [{ "id": "...", "body": "haha", "createdAt": "...", "author": { "id": "...", "username": "pip", "name": "Pip", "image": "" } }],
    "likedByMe": false
  }]
}
```

Error: `401` if unauthenticated.

### Create post

`POST /api/feed` — authentication required.

Request body: `{ "body": "Park day!", "attachment": "/uploads/park.png" }`. `attachment` is optional.

Success (`201`): `{ "post": { "id": "...", "body": "Park day!", "author": {}, "likes": [], "comments": [] } }`.

Errors: `400` if `body` is empty; `401` if unauthenticated.

### Feed attachment upload

`POST /api/feed/upload` — authentication required, `multipart/form-data` with an `attachment` image file.

Success (`200`): `{ "url": "/uploads/timestamp-file.png" }`.

Errors: `400` if the file is absent, not an image, or exceeds 5 MB; `401` if unauthenticated.

### Delete post

`DELETE /api/feed/:id` — authentication required. Only the post author can delete it.

Success (`200`): `{ "success": true }`.

Errors: `401` if unauthenticated; `403` if the requester is not the author; `404` if the post is missing.

### Like post

`POST /api/feed/:id/like` — authentication required. Each registered user can like a specific post once.

Success (`200`): `{ "liked": true }`. A like on another user's post creates a notification.

Errors: `401` if unauthenticated; `404` if the post is missing; `409` if the user already liked it.

### Add comment

`POST /api/feed/:id/comments` — authentication required.

Request body: `{ "body": "haha" }`.

Success (`201`): `{ "success": true }`. A comment on another user's post creates a notification containing the comment text.

Errors: `400` for an empty comment; `401` if unauthenticated; `404` if the post is missing.

## Notifications

`GET /api/notifications` — authentication required.

Returns up to 30 most recent `like`, `comment`, `follow`, `adoption_request`, and `message` notifications for the current user. Each incoming private message creates a `message` notification whose `commentBody` contains the message text.

Success (`200`):

```json
{
  "notifications": [{
    "id": "...", "type": "comment", "commentBody": "haha", "createdAt": "...",
    "actor": { "id": "...", "username": "pip", "name": "Pip" },
    "postBody": "Park day!"
  }]
}
```

For a follow notification, `type` is `follow` and `postBody` is an empty string. For an adoption request, `type` is `adoption_request`, `postBody` is empty, and `adoptionStatus` is `pending`, `approved`, or `declined`. Only the notification recipient can approve or decline a pending request through `PATCH /api/users/adopt`.

Error: `401` if unauthenticated.

## Direct messages

Direct messages are private: the API returns only messages where the logged-in user is either the sender or recipient. The message panel is available on each public profile page.

### Read a private conversation

`GET /api/messages?userId=:id` — authentication required.

Success (`200`):

```json
{
  "currentUserId": "...",
  "messages": [{ "id": "...", "senderId": "...", "recipientId": "...", "body": "Hello!", "createdAt": "..." }]
}
```

Errors: `400` if `userId` is missing; `401` if unauthenticated.

### List private message inbox

`GET /api/messages/inbox` — authentication required.

Returns the current user's private conversations, newest message first, with the other participant, last message, and unread count. This endpoint powers the **Private messages** section on the user's own profile.

Success (`200`):

```json
{
  "conversations": [{
    "user": { "id": "...", "username": "pip", "name": "Pip", "image": "" },
    "lastBody": "Hello!", "lastCreatedAt": "...", "unreadCount": 1
  }]
}
```

Error: `401` if unauthenticated.

### Send a private message

`POST /api/messages` — authentication required.

Request body:

```json
{ "recipientId": "user-object-id", "body": "Hello!" }
```

Success (`201`): `{ "message": { "id": "...", "senderId": "...", "recipientId": "...", "body": "Hello!", "createdAt": "..." } }`.

The recipient receives a `message` notification and can open the conversation and reply from the Private messages section of their own profile.

Errors: `400` for an empty message, invalid recipient, or self-message; `401` if unauthenticated; `404` if the recipient does not exist.

## Adoption and spots

### Adopt a user/dog profile

`POST /api/users/adopt` — authentication required.

Request body: `{ "dogId": "user-object-id" }`.

Success (`201`): `{ "success": true, "pending": true, "message": "Adoption request sent for approval" }`. The target profile receives an `adoption_request` notification and must approve it before the adoption is completed.

`PATCH /api/users/adopt` — authentication required by the user receiving the request. Request body: `{ "notificationId": "...", "decision": "approved" }` or `{ "notificationId": "...", "decision": "declined" }`.

Success (`200`): `{ "success": true, "adoptionStatus": "approved" }`. Approval sets the target profile's `adopted` status and records the adopter.

Errors: `400` for invalid requests, self-adoption, or an already adopted profile; `401` if unauthenticated; `404` if the profile/request is missing or already handled; `409` for a duplicate pending request; `500` for an unexpected error.

### Dog-friendly spots

`GET /api/users/spots` returns all saved spots (`200`): `{ "spots": [] }`.

`POST /api/users/spots` — authentication required. Request body accepts `{ "title", "description", "type", "address", "lat", "lng" }`.

Success (`200`): `{ "spot": { "_id": "...", "title": "..." }, "success": true }`.

Errors: `401` if unauthenticated; `500` for an unexpected error.
