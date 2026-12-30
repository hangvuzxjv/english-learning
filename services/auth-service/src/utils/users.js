function toPublicUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.display_name,
    avatar: row.avatar,
    role: row.role,
    is_active: row.is_active === undefined ? true : Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.xp === undefined ? {} : { xp: Number(row.xp) }),
    ...(row.gems === undefined ? {} : { gems: Number(row.gems) }),
    ...(row.hearts === undefined ? {} : { hearts: Number(row.hearts) }),
    ...(row.streak === undefined ? {} : { streak: Number(row.streak) }),
    ...(row.streak_freezes === undefined ? {} : { streak_freezes: Number(row.streak_freezes) }),
  };
}

module.exports = { toPublicUser };
