// Generated from schema/campus.fbs by scripts/gen-schema.sh. Do not edit.
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../tmp/tmp.5CRG1zr7GZ/seu.ts
var seu_exports = {};
__export(seu_exports, {
  Base: () => Base,
  BaseT: () => BaseT,
  Campus: () => Campus,
  CampusT: () => CampusT,
  File: () => File,
  FileT: () => FileT
});

// ../../tmp/tmp.5CRG1zr7GZ/seu/base.ts
import * as flatbuffers3 from "flatbuffers";

// ../../tmp/tmp.5CRG1zr7GZ/seu/campus.ts
import * as flatbuffers2 from "flatbuffers";

// ../../tmp/tmp.5CRG1zr7GZ/seu/file.ts
import * as flatbuffers from "flatbuffers";
var File = class _File {
  bb = null;
  bb_pos = 0;
  __init(i, bb) {
    this.bb_pos = i;
    this.bb = bb;
    return this;
  }
  static getRootAsFile(bb, obj) {
    return (obj || new _File()).__init(bb.readInt32(bb.position()) + bb.position(), bb);
  }
  static getSizePrefixedRootAsFile(bb, obj) {
    bb.setPosition(bb.position() + flatbuffers.SIZE_PREFIX_LENGTH);
    return (obj || new _File()).__init(bb.readInt32(bb.position()) + bb.position(), bb);
  }
  path(optionalEncoding) {
    const offset = this.bb.__offset(this.bb_pos, 4);
    return offset ? this.bb.__string(this.bb_pos + offset, optionalEncoding) : null;
  }
  body(optionalEncoding) {
    const offset = this.bb.__offset(this.bb_pos, 6);
    return offset ? this.bb.__string(this.bb_pos + offset, optionalEncoding) : null;
  }
  static startFile(builder) {
    builder.startObject(2);
  }
  static addPath(builder, pathOffset) {
    builder.addFieldOffset(0, pathOffset, 0);
  }
  static addBody(builder, bodyOffset) {
    builder.addFieldOffset(1, bodyOffset, 0);
  }
  static endFile(builder) {
    const offset = builder.endObject();
    builder.requiredField(offset, 4);
    builder.requiredField(offset, 6);
    return offset;
  }
  static createFile(builder, pathOffset, bodyOffset) {
    _File.startFile(builder);
    _File.addPath(builder, pathOffset);
    _File.addBody(builder, bodyOffset);
    return _File.endFile(builder);
  }
  unpack() {
    return new FileT(
      this.path(),
      this.body()
    );
  }
  unpackTo(_o) {
    _o.path = this.path();
    _o.body = this.body();
  }
};
var FileT = class {
  constructor(path = null, body = null) {
    this.path = path;
    this.body = body;
  }
  path;
  body;
  pack(builder) {
    const path = this.path !== null ? builder.createString(this.path) : 0;
    const body = this.body !== null ? builder.createString(this.body) : 0;
    return File.createFile(
      builder,
      path,
      body
    );
  }
};

// ../../tmp/tmp.5CRG1zr7GZ/seu/campus.ts
var Campus = class _Campus {
  bb = null;
  bb_pos = 0;
  __init(i, bb) {
    this.bb_pos = i;
    this.bb = bb;
    return this;
  }
  static getRootAsCampus(bb, obj) {
    return (obj || new _Campus()).__init(bb.readInt32(bb.position()) + bb.position(), bb);
  }
  static getSizePrefixedRootAsCampus(bb, obj) {
    bb.setPosition(bb.position() + flatbuffers2.SIZE_PREFIX_LENGTH);
    return (obj || new _Campus()).__init(bb.readInt32(bb.position()) + bb.position(), bb);
  }
  id(optionalEncoding) {
    const offset = this.bb.__offset(this.bb_pos, 4);
    return offset ? this.bb.__string(this.bb_pos + offset, optionalEncoding) : null;
  }
  name(optionalEncoding) {
    const offset = this.bb.__offset(this.bb_pos, 6);
    return offset ? this.bb.__string(this.bb_pos + offset, optionalEncoding) : null;
  }
  site(optionalEncoding) {
    const offset = this.bb.__offset(this.bb_pos, 8);
    return offset ? this.bb.__string(this.bb_pos + offset, optionalEncoding) : null;
  }
  extra(index, obj) {
    const offset = this.bb.__offset(this.bb_pos, 10);
    return offset ? (obj || new File()).__init(this.bb.__indirect(this.bb.__vector(this.bb_pos + offset) + index * 4), this.bb) : null;
  }
  extraLength() {
    const offset = this.bb.__offset(this.bb_pos, 10);
    return offset ? this.bb.__vector_len(this.bb_pos + offset) : 0;
  }
  static startCampus(builder) {
    builder.startObject(4);
  }
  static addId(builder, idOffset) {
    builder.addFieldOffset(0, idOffset, 0);
  }
  static addName(builder, nameOffset) {
    builder.addFieldOffset(1, nameOffset, 0);
  }
  static addSite(builder, siteOffset) {
    builder.addFieldOffset(2, siteOffset, 0);
  }
  static addExtra(builder, extraOffset) {
    builder.addFieldOffset(3, extraOffset, 0);
  }
  static createExtraVector(builder, data) {
    builder.startVector(4, data.length, 4);
    for (let i = data.length - 1; i >= 0; i--) {
      builder.addOffset(data[i]);
    }
    return builder.endVector();
  }
  static startExtraVector(builder, numElems) {
    builder.startVector(4, numElems, 4);
  }
  static endCampus(builder) {
    const offset = builder.endObject();
    builder.requiredField(offset, 4);
    builder.requiredField(offset, 6);
    builder.requiredField(offset, 8);
    return offset;
  }
  static createCampus(builder, idOffset, nameOffset, siteOffset, extraOffset) {
    _Campus.startCampus(builder);
    _Campus.addId(builder, idOffset);
    _Campus.addName(builder, nameOffset);
    _Campus.addSite(builder, siteOffset);
    _Campus.addExtra(builder, extraOffset);
    return _Campus.endCampus(builder);
  }
  unpack() {
    return new CampusT(
      this.id(),
      this.name(),
      this.site(),
      this.bb.createObjList(this.extra.bind(this), this.extraLength())
    );
  }
  unpackTo(_o) {
    _o.id = this.id();
    _o.name = this.name();
    _o.site = this.site();
    _o.extra = this.bb.createObjList(this.extra.bind(this), this.extraLength());
  }
};
var CampusT = class {
  constructor(id = null, name = null, site = null, extra = []) {
    this.id = id;
    this.name = name;
    this.site = site;
    this.extra = extra;
  }
  id;
  name;
  site;
  extra;
  pack(builder) {
    const id = this.id !== null ? builder.createString(this.id) : 0;
    const name = this.name !== null ? builder.createString(this.name) : 0;
    const site = this.site !== null ? builder.createString(this.site) : 0;
    const extra = Campus.createExtraVector(builder, builder.createObjectOffsetList(this.extra));
    return Campus.createCampus(
      builder,
      id,
      name,
      site,
      extra
    );
  }
};

// ../../tmp/tmp.5CRG1zr7GZ/seu/base.ts
var Base = class _Base {
  bb = null;
  bb_pos = 0;
  __init(i, bb) {
    this.bb_pos = i;
    this.bb = bb;
    return this;
  }
  static getRootAsBase(bb, obj) {
    return (obj || new _Base()).__init(bb.readInt32(bb.position()) + bb.position(), bb);
  }
  static getSizePrefixedRootAsBase(bb, obj) {
    bb.setPosition(bb.position() + flatbuffers3.SIZE_PREFIX_LENGTH);
    return (obj || new _Base()).__init(bb.readInt32(bb.position()) + bb.position(), bb);
  }
  static bufferHasIdentifier(bb) {
    return bb.__has_identifier("SEUB");
  }
  main(optionalEncoding) {
    const offset = this.bb.__offset(this.bb_pos, 4);
    return offset ? this.bb.__string(this.bb_pos + offset, optionalEncoding) : null;
  }
  built(optionalEncoding) {
    const offset = this.bb.__offset(this.bb_pos, 6);
    return offset ? this.bb.__string(this.bb_pos + offset, optionalEncoding) : null;
  }
  files(index, obj) {
    const offset = this.bb.__offset(this.bb_pos, 8);
    return offset ? (obj || new File()).__init(this.bb.__indirect(this.bb.__vector(this.bb_pos + offset) + index * 4), this.bb) : null;
  }
  filesLength() {
    const offset = this.bb.__offset(this.bb_pos, 8);
    return offset ? this.bb.__vector_len(this.bb_pos + offset) : 0;
  }
  campuses(index, obj) {
    const offset = this.bb.__offset(this.bb_pos, 10);
    return offset ? (obj || new Campus()).__init(this.bb.__indirect(this.bb.__vector(this.bb_pos + offset) + index * 4), this.bb) : null;
  }
  campusesLength() {
    const offset = this.bb.__offset(this.bb_pos, 10);
    return offset ? this.bb.__vector_len(this.bb_pos + offset) : 0;
  }
  mainId(optionalEncoding) {
    const offset = this.bb.__offset(this.bb_pos, 12);
    return offset ? this.bb.__string(this.bb_pos + offset, optionalEncoding) : null;
  }
  mainFiles(index, obj) {
    const offset = this.bb.__offset(this.bb_pos, 14);
    return offset ? (obj || new File()).__init(this.bb.__indirect(this.bb.__vector(this.bb_pos + offset) + index * 4), this.bb) : null;
  }
  mainFilesLength() {
    const offset = this.bb.__offset(this.bb_pos, 14);
    return offset ? this.bb.__vector_len(this.bb_pos + offset) : 0;
  }
  static startBase(builder) {
    builder.startObject(6);
  }
  static addMain(builder, mainOffset) {
    builder.addFieldOffset(0, mainOffset, 0);
  }
  static addBuilt(builder, builtOffset) {
    builder.addFieldOffset(1, builtOffset, 0);
  }
  static addFiles(builder, filesOffset) {
    builder.addFieldOffset(2, filesOffset, 0);
  }
  static createFilesVector(builder, data) {
    builder.startVector(4, data.length, 4);
    for (let i = data.length - 1; i >= 0; i--) {
      builder.addOffset(data[i]);
    }
    return builder.endVector();
  }
  static startFilesVector(builder, numElems) {
    builder.startVector(4, numElems, 4);
  }
  static addCampuses(builder, campusesOffset) {
    builder.addFieldOffset(3, campusesOffset, 0);
  }
  static createCampusesVector(builder, data) {
    builder.startVector(4, data.length, 4);
    for (let i = data.length - 1; i >= 0; i--) {
      builder.addOffset(data[i]);
    }
    return builder.endVector();
  }
  static startCampusesVector(builder, numElems) {
    builder.startVector(4, numElems, 4);
  }
  static addMainId(builder, mainIdOffset) {
    builder.addFieldOffset(4, mainIdOffset, 0);
  }
  static addMainFiles(builder, mainFilesOffset) {
    builder.addFieldOffset(5, mainFilesOffset, 0);
  }
  static createMainFilesVector(builder, data) {
    builder.startVector(4, data.length, 4);
    for (let i = data.length - 1; i >= 0; i--) {
      builder.addOffset(data[i]);
    }
    return builder.endVector();
  }
  static startMainFilesVector(builder, numElems) {
    builder.startVector(4, numElems, 4);
  }
  static endBase(builder) {
    const offset = builder.endObject();
    builder.requiredField(offset, 4);
    builder.requiredField(offset, 6);
    builder.requiredField(offset, 8);
    builder.requiredField(offset, 10);
    builder.requiredField(offset, 12);
    builder.requiredField(offset, 14);
    return offset;
  }
  static finishBaseBuffer(builder, offset) {
    builder.finish(offset, "SEUB");
  }
  static finishSizePrefixedBaseBuffer(builder, offset) {
    builder.finish(offset, "SEUB", true);
  }
  static createBase(builder, mainOffset, builtOffset, filesOffset, campusesOffset, mainIdOffset, mainFilesOffset) {
    _Base.startBase(builder);
    _Base.addMain(builder, mainOffset);
    _Base.addBuilt(builder, builtOffset);
    _Base.addFiles(builder, filesOffset);
    _Base.addCampuses(builder, campusesOffset);
    _Base.addMainId(builder, mainIdOffset);
    _Base.addMainFiles(builder, mainFilesOffset);
    return _Base.endBase(builder);
  }
  unpack() {
    return new BaseT(
      this.main(),
      this.built(),
      this.bb.createObjList(this.files.bind(this), this.filesLength()),
      this.bb.createObjList(this.campuses.bind(this), this.campusesLength()),
      this.mainId(),
      this.bb.createObjList(this.mainFiles.bind(this), this.mainFilesLength())
    );
  }
  unpackTo(_o) {
    _o.main = this.main();
    _o.built = this.built();
    _o.files = this.bb.createObjList(this.files.bind(this), this.filesLength());
    _o.campuses = this.bb.createObjList(this.campuses.bind(this), this.campusesLength());
    _o.mainId = this.mainId();
    _o.mainFiles = this.bb.createObjList(this.mainFiles.bind(this), this.mainFilesLength());
  }
};
var BaseT = class {
  constructor(main = null, built = null, files = [], campuses = [], mainId = null, mainFiles = []) {
    this.main = main;
    this.built = built;
    this.files = files;
    this.campuses = campuses;
    this.mainId = mainId;
    this.mainFiles = mainFiles;
  }
  main;
  built;
  files;
  campuses;
  mainId;
  mainFiles;
  pack(builder) {
    const main = this.main !== null ? builder.createString(this.main) : 0;
    const built = this.built !== null ? builder.createString(this.built) : 0;
    const files = Base.createFilesVector(builder, builder.createObjectOffsetList(this.files));
    const campuses = Base.createCampusesVector(builder, builder.createObjectOffsetList(this.campuses));
    const mainId = this.mainId !== null ? builder.createString(this.mainId) : 0;
    const mainFiles = Base.createMainFilesVector(builder, builder.createObjectOffsetList(this.mainFiles));
    return Base.createBase(
      builder,
      main,
      built,
      files,
      campuses,
      mainId,
      mainFiles
    );
  }
};
export {
  seu_exports as seu
};
