import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { requireAdmin } from '@/lib/admin-auth';
import { sanitizeInput, validatePasswordStrength } from '@/lib/security';
import { connectMongo, User } from '@/lib/mongodb';
import { readJsonBody } from '@/lib/read-json';
import mongoose from 'mongoose';

function parseUserId(id) {
  const value = String(id || '').trim();
  if (!mongoose.Types.ObjectId.isValid(value)) return null;
  if (String(new mongoose.Types.ObjectId(value)) !== value) return null;
  return value;
}

export async function PATCH(request, context) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const { params } = context;
    const { id } = await params;
    const userId = parseUserId(id);
    if (!userId) {
      return NextResponse.json({ error: 'Invalid user id' }, { status: 400 });
    }
    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { role, isVerified, name, newPassword } = parsed.body || {};

    await connectMongo();
    const userDoc = await User.findById(userId);
    if (!userDoc) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (role !== undefined) {
      const cleanRole = sanitizeInput(role, 20);
      if (!['student', 'admin'].includes(cleanRole)) {
        return NextResponse.json({ error: 'Role must be student or admin.' }, { status: 400 });
      }
      userDoc.role = cleanRole;
    }
    if (isVerified !== undefined) userDoc.isVerified = Boolean(isVerified);
    if (name) userDoc.name = sanitizeInput(name, 60);

    if (newPassword) {
      const pwValidation = validatePasswordStrength(String(newPassword).trim());
      if (!pwValidation.valid) {
        return NextResponse.json({ error: pwValidation.error }, { status: 400 });
      }
      const salt = await bcrypt.genSalt(10);
      userDoc.password = await bcrypt.hash(String(newPassword).trim(), salt);
      userDoc.tokenVersion = (userDoc.tokenVersion || 0) + 1;
    }

    await userDoc.save();

    return NextResponse.json({
      success: true,
      message: newPassword ? 'Password and details updated successfully' : 'User updated successfully',
      user: {
        id: userDoc._id.toString(),
        name: userDoc.name,
        email: userDoc.email,
        role: userDoc.role,
        isVerified: userDoc.isVerified,
      },
    });
  } catch (err) {
    console.error('[Admin User Update Error]:', err);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const { params } = context;
    const { id } = await params;
    const userId = parseUserId(id);
    if (!userId) {
      return NextResponse.json({ error: 'Invalid user id' }, { status: 400 });
    }
    await connectMongo();
    const deleted = await User.findByIdAndDelete(userId);
    if (!deleted) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    console.error('[Admin User Delete Error]:', err);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}
