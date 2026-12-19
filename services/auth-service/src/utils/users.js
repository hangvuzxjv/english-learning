function toPublicUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.display_name,
    avatar: row.avatar,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

module.exports = { toPublicUser };
