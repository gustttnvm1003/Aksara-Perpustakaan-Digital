import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const bookSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      index: true,
    },
    author: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      default: 'Fiksi',
      trim: true,
      index: true,
    },
    color: {
      type: String,
      default: 'sea',
      trim: true,
    },
    label: {
      type: String,
      required: true,
    },
    sub: {
      type: String,
      default: '',
    },
    tag: {
      type: String,
      default: '',
    },
    synopsis: {
      type: String,
      default: '',
    },
    totalCopies: {
      type: Number,
      default: 5,
      min: 0,
      max: 999,
    },
    coverImage: {
      type: String,
      default: null,
    },
    pdfUrl: {
      type: String,
      default: null,
    },
    ebookContent: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export type BookDocument = InferSchemaType<typeof bookSchema> & {
  _id: mongoose.Types.ObjectId
}

export type SerializedBook = {
  id: string
  title: string
  author: string
  category: string
  color: string
  label: string
  sub: string
  tag: string
  synopsis: string
  totalCopies: number
  coverImage?: string
  pdfUrl?: string
  ebookContent?: string
  createdAt?: string
  updatedAt?: string
}

export function serializeBook(doc: BookDocument | Record<string, unknown>): SerializedBook {
  const raw = doc as Record<string, unknown>
  return {
    id: String(raw._id ?? raw.id ?? ''),
    title: String(raw.title ?? ''),
    author: String(raw.author ?? ''),
    category: String(raw.category ?? 'Fiksi'),
    color: String(raw.color ?? 'sea'),
    label: String(raw.label ?? raw.title ?? ''),
    sub: String(raw.sub ?? ''),
    tag: String(raw.tag ?? ''),
    synopsis: String(raw.synopsis ?? ''),
    totalCopies: typeof raw.totalCopies === 'number' ? raw.totalCopies : 5,
    coverImage: typeof raw.coverImage === 'string' && raw.coverImage ? raw.coverImage : undefined,
    pdfUrl: typeof raw.pdfUrl === 'string' && raw.pdfUrl ? raw.pdfUrl : undefined,
    ebookContent:
      typeof raw.ebookContent === 'string' && raw.ebookContent ? raw.ebookContent : undefined,
    createdAt: raw.createdAt ? new Date(String(raw.createdAt)).toISOString() : undefined,
    updatedAt: raw.updatedAt ? new Date(String(raw.updatedAt)).toISOString() : undefined,
  }
}

export const BookModel =
  (mongoose.models.Book as mongoose.Model<BookDocument> | undefined) ||
  mongoose.model<BookDocument>('Book', bookSchema, 'books')
